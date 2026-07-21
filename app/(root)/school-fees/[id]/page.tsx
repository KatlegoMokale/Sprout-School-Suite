"use client";

import { Button } from '@/components/ui/button'
import { Table, TableBody, TableHead, TableHeader, TableRow, TableCell, TableFooter } from '@/components/ui/table'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import React, { useEffect, useState } from 'react'
import { IStudent, ITransactions, IStudentFeesSchema, ISchoolFees } from "@/lib/utils";
import { jsPDF } from "jspdf";
import "jspdf-autotable";
import Link from 'next/link';
import { ChevronLeft, FileText, Save, SlidersHorizontal } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { calculateRegistrationBudget, getEffectiveStudentFeeRegistrations, isRegistrationMonthExempt, SCHOOL_MONTHS } from '@/lib/fee-calculations';
import { getStudentFeeRegistrationYear } from '@/lib/utils';

type FeeSettingsForm = {
  startDate: string;
  endDate: string;
  discountType: "none" | "percentage" | "amount";
  discountValue: number;
  fullExemption: boolean;
  exemptedMonths: string[];
  competitionWinner: boolean;
  competitionTitle: string;
  registrationNotes: string;
};

const emptyFeeSettings: FeeSettingsForm = {
  startDate: "",
  endDate: "",
  discountType: "none",
  discountValue: 0,
  fullExemption: false,
  exemptedMonths: [],
  competitionWinner: false,
  competitionTitle: "",
  registrationNotes: "",
};

// Moved helper functions outside component
const isLeapYear = (year: number): boolean => {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
};

const getLastDayOfMonth = (year: number, month: number): number => {
  if (month === 1) { // February
    return isLeapYear(year) ? 29 : 28;
  }
  const thirtyDayMonths = [3, 5, 8, 10]; // April, June, September, November
  return thirtyDayMonths.includes(month) ? 30 : 31;
};

const adjustPaymentDate = (year: number, month: number, day: number): Date => {
  const lastDay = getLastDayOfMonth(year, month);
  return new Date(year, month, Math.min(day, lastDay));
};

// Moved generateStatementItems outside component
const generateStatementItems = (transactions: ITransactions[], fees: IStudentFeesSchema[], schoolFees: ISchoolFees[]) => {
  const items = [];
  let balance = 0;
  const currentDate = new Date();

  // Sort fees by startDate
  const effectiveFees = getEffectiveStudentFeeRegistrations(fees).sort(
    (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
  );

  // Process fees and transactions
  for (const fee of effectiveFees) {
    const startDate = new Date(fee.startDate);
    const endDate = new Date(fee.endDate);

    // Only process if start date is before or equal to current date
    if (startDate <= currentDate) {
      // Find the corresponding school fee
      const schoolFee = schoolFees.find(sf => sf.$id === fee.schoolFeesRegId);
      if (schoolFee) {
        // Add registration fee
        balance += schoolFee.registrationFee;
        items.push({
          date: startDate.toISOString(),
          description: `Registration Fee`,
          debit: schoolFee.registrationFee,
          credit: 0,
          balance: balance
        });
      }

      if (fee.competitionWinner) {
        const competitionCredit = Math.max(
          0,
          (fee.totalFees || 0) - Number(schoolFee?.registrationFee || 0)
        );

        if (competitionCredit > 0) {
          balance -= competitionCredit;
          items.push({
            date: startDate.toISOString(),
            description: `Competition Credit - Full Year`,
            debit: 0,
            credit: competitionCredit,
            balance: balance,
          });
        }

        continue;
      }

      let accruedMonthlyFees = 0;

      // Add first monthly fee on startDate
      if (!isRegistrationMonthExempt(fee, startDate)) {
        balance += fee.fees;
        accruedMonthlyFees += fee.fees;
        items.push({
          date: startDate.toISOString(),
          description: `Monthly Fee - ${startDate.toLocaleString('default', { month: 'long' })}`,
          debit: fee.fees,
          credit: 0,
          balance: balance
        });
      }

      let currentDate = new Date(startDate);
      currentDate.setMonth(currentDate.getMonth() + 1); // Move to next month for subsequent fees

      while (currentDate <= endDate && currentDate <= new Date()) {
        const feeDate = adjustPaymentDate(currentDate.getFullYear(), currentDate.getMonth(), fee.paymentDate);
        
        // Add monthly fee
        if (!isRegistrationMonthExempt(fee, currentDate)) {
          balance += fee.fees;
          accruedMonthlyFees += fee.fees;
          items.push({
            date: feeDate.toISOString(),
            description: `Monthly Fee - ${currentDate.toLocaleString('default', { month: 'long' })}`,
            debit: fee.fees,
            credit: 0,
            balance: balance
          });
        }

        currentDate.setMonth(currentDate.getMonth() + 1);
      }

      const discountAmount = Math.max(
        0,
        fee.discountType === "percentage"
          ? Math.min(
              accruedMonthlyFees,
              accruedMonthlyFees * (Math.max(0, Number(fee.discountValue || 0)) / 100)
            )
          : fee.discountType === "amount"
          ? Math.min(accruedMonthlyFees, Math.max(0, Number(fee.discountValue || 0)))
          : 0
      );
      if (discountAmount > 0) {
        balance -= discountAmount;
        items.push({
          date: startDate.toISOString(),
          description:
            fee.discountType === "percentage"
              ? `Discount - ${Number(fee.discountValue || 0)}%`
              : "Account Discount",
          debit: 0,
          credit: discountAmount,
          balance,
        });
      }
    }
  }

  // Add transaction items
  for (const transaction of transactions) {
    const transactionDate = new Date(transaction.paymentDate);
    if (!Number.isNaN(transactionDate.getTime())) {
      balance -= transaction.amount;
      items.push({
        date: transactionDate.toISOString(),
        description: `Payment - ${transaction.paymentMethod}`,
        debit: 0,
        credit: transaction.amount,
        balance: balance
      });
    }
  }

  // Sort items by date
  items.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Recalculate balance
  balance = 0;
  for (const item of items) {
    balance += item.debit - item.credit;
    item.balance = balance;
  }

  return items;
};

const toDDMMYY = (date: Date) => {
  const dd = `${date.getDate()}`.padStart(2, "0");
  const mm = `${date.getMonth() + 1}`.padStart(2, "0");
  const yy = `${date.getFullYear()}`.slice(-2);
  return `${dd}/${mm}/${yy}`;
};

const formatCurrency = (value: number) => `R${value.toFixed(2)}`;

const loadImageAsDataUrl = async (src: string) => {
  try {
    const response = await fetch(src);
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error("Failed to load image"));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

const StudentInvoice = ({ params }: { params: Promise<{ id: string }> }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [student, setStudent] = useState<IStudent | null>(null);
  const [transactions, setTransactions] = useState<ITransactions[]>([]);
  const [studentFees, setStudentFees] = useState<IStudentFeesSchema[]>([]);
  const [schoolFees, setSchoolFees] = useState<ISchoolFees[]>([]);
  const [statementItems, setStatementItems] = useState<any[]>([]);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedRegistrationId, setSelectedRegistrationId] = useState('');
  const [feeSettings, setFeeSettings] = useState<FeeSettingsForm>(emptyFeeSettings);
  const [isSavingFeeSettings, setIsSavingFeeSettings] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const unwrappedParams = await params;
        const [studentResponse, transactionsResponse, studentFeesResponse, schoolFeesResponse] = await Promise.all([
          fetch(`/api/students/${unwrappedParams.id}`),
          fetch(`/api/fee-transactions`),
          fetch(`/api/student-fees`),
          fetch(`/api/school-fees`)
        ]);

        if (!studentResponse.ok || !transactionsResponse.ok || !studentFeesResponse.ok || !schoolFeesResponse.ok) 
          throw new Error("Failed to fetch data");

        const studentData: IStudent = await studentResponse.json();
        const transactionsData: ITransactions[] = await transactionsResponse.json();
        const studentFeesData: IStudentFeesSchema[] = await studentFeesResponse.json();
        const schoolFeesData: ISchoolFees[] = await schoolFeesResponse.json();

        setStudent(studentData);
        
        const filteredTransactions = transactionsData.filter(t => t.studentId === unwrappedParams.id);
        const filteredStudentFees = studentFeesData.filter(f => f.studentId === unwrappedParams.id);
        
        setTransactions(filteredTransactions);
        setStudentFees(filteredStudentFees);
        setSchoolFees(schoolFeesData);
        setSelectedRegistrationId((current) => {
          if (filteredStudentFees.some((fee) => fee.$id === current)) return current;
          return [...filteredStudentFees]
            .sort((left, right) => getStudentFeeRegistrationYear(right) - getStudentFeeRegistrationYear(left))[0]?.$id || '';
        });

        const items = generateStatementItems(
          filteredTransactions,
          filteredStudentFees,
          schoolFeesData
        );
        setStatementItems(items);

      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [params]); // No need to include generateStatementItems anymore

  useEffect(() => {
    const registration = studentFees.find((fee) => fee.$id === selectedRegistrationId);
    if (!registration) {
      setFeeSettings(emptyFeeSettings);
      return;
    }

    setFeeSettings({
      startDate: String(registration.startDate || '').slice(0, 10),
      endDate: String(registration.endDate || '').slice(0, 10),
      discountType: registration.discountType || 'none',
      discountValue: Number(registration.discountValue || 0),
      fullExemption: Boolean(registration.fullExemption),
      exemptedMonths: registration.exemptedMonths || [],
      competitionWinner: Boolean(registration.competitionWinner),
      competitionTitle: registration.competitionTitle || '',
      registrationNotes: registration.registrationNotes || '',
    });
  }, [selectedRegistrationId, studentFees]);

  const selectedRegistration = studentFees.find((fee) => fee.$id === selectedRegistrationId);
  const selectedPlan = schoolFees.find((plan) => plan.$id === selectedRegistration?.schoolFeesRegId);
  const feeBudget = selectedRegistration
    ? calculateRegistrationBudget({ ...selectedRegistration, ...feeSettings }, selectedPlan)
    : null;

  const toggleExemptedMonth = (month: string, checked: boolean) => {
    setFeeSettings((current) => ({
      ...current,
      exemptedMonths: checked
        ? Array.from(new Set([...current.exemptedMonths, month]))
        : current.exemptedMonths.filter((item) => item !== month),
    }));
  };

  const saveFeeSettings = async () => {
    if (!student || !selectedRegistration) return;
    setIsSavingFeeSettings(true);

    try {
      const response = await fetch('/api/student-fees/special-case', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: student.$id,
          registrationId: selectedRegistration.$id,
          registrationYear: getStudentFeeRegistrationYear(selectedRegistration),
          ...feeSettings,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || 'Failed to update fee settings.');

      const updatedById = new Map<string, IStudentFeesSchema>(
        (result.data || []).map((registration: IStudentFeesSchema) => [registration.$id, registration])
      );
      const updatedFees = studentFees.map((registration) => updatedById.get(registration.$id) || registration);
      setStudentFees(updatedFees);
      setStatementItems(generateStatementItems(transactions, updatedFees, schoolFees));
      setStudent((current) => current ? { ...current, balance: Number(result.balance || 0) } : current);
      toast({ title: 'Fee Settings Updated', description: result.message });
    } catch (error) {
      toast({
        title: 'Unable to Update Fees',
        description: error instanceof Error ? error.message : 'Failed to update fee settings.',
        variant: 'destructive',
      });
    } finally {
      setIsSavingFeeSettings(false);
    }
  };

  const filterStatementItems = () => {
    if (!startDate && !endDate) return statementItems;

    return statementItems.filter(item => {
      const itemDate = new Date(item.date);
      const start = startDate ? new Date(startDate) : new Date(0);
      const end = endDate ? new Date(endDate) : new Date();
      return itemDate >= start && itemDate <= end;
    });
  };

  const generatePDF = async () => {
    if (!student) return null;

    const filteredItems = filterStatementItems();
    const totalBalance = filteredItems.length > 0 ? filteredItems[filteredItems.length - 1].balance : 0;
    const now = new Date();
    const letterheadDataUrl = await loadImageAsDataUrl("/letterhead.png");

    const totalPaid = filteredItems.reduce((sum, item) => sum + item.credit, 0);
    const currentMonthBilled = filteredItems
      .filter((item) => {
        const d = new Date(item.date);
        return item.debit > 0 && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
      .reduce((sum, item) => sum + item.debit, 0);
    const billedThisYear = filteredItems
      .filter((item) => new Date(item.date).getFullYear() === now.getFullYear())
      .reduce((sum, item) => sum + item.debit, 0);
    const paidThisYear = filteredItems
      .filter((item) => new Date(item.date).getFullYear() === now.getFullYear())
      .reduce((sum, item) => sum + item.credit, 0);
    const outstandingYear = billedThisYear - paidThisYear;

    const doc = new jsPDF();

    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 210, 297, "F");

    let contentStartY = 78;
    if (letterheadDataUrl) {
      const pageWidth = doc.internal.pageSize.getWidth();
      const letterheadWidth = pageWidth;
      const letterheadHeight = letterheadWidth / 4;
      const letterheadY = 10;
      doc.addImage(letterheadDataUrl, "PNG", 0, letterheadY, letterheadWidth, letterheadHeight);
      contentStartY = letterheadY + letterheadHeight + 8;
    }

    doc.setFillColor(0, 129, 135);
    doc.rect(0, contentStartY, 210, 10, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("SCHOOL FEES STATEMENT", 105, contentStartY + 6.5, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.text(`Date: ${toDDMMYY(now)}`, 206, contentStartY + 6.5, { align: "right" });

    doc.setFillColor(122, 145, 0);
    doc.rect(15, contentStartY + 17, 85, 7, "F");
    doc.rect(110, contentStartY + 17, 85, 7, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.text("Student Information:", 17, contentStartY + 22);
    doc.text("Financial Summary:", 112, contentStartY + 22);

    doc.setTextColor(0, 0, 0);
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text(`Name: ${student.firstName} ${student.surname}`, 15, contentStartY + 30);
    doc.text(`Age: ${student.age || "N/A"}`, 15, contentStartY + 36);
    const monthlyFees = studentFees.length > 0 ? studentFees[0].fees : 0;
    doc.text(`Monthly Fees: ${formatCurrency(monthlyFees)}`, 15, contentStartY + 42);

    doc.text(`Total Paid: ${formatCurrency(totalPaid)}`, 110, contentStartY + 30);
    doc.text(`Fees Billed (Current): ${formatCurrency(currentMonthBilled)}`, 110, contentStartY + 36);
    doc.text(`Fees Billed (Year): ${formatCurrency(billedThisYear)}`, 110, contentStartY + 42);
    doc.setTextColor(0, 109, 118);
    doc.setFont("helvetica", "bold");
    doc.text(`Outstanding (Year): ${formatCurrency(outstandingYear)}`, 110, contentStartY + 48);
    doc.text(`Outstanding (Current): ${formatCurrency(totalBalance)}`, 110, contentStartY + 54);

    doc.setFillColor(122, 145, 0);
    doc.rect(15, contentStartY + 62, 180, 7, "F");
    doc.setTextColor(255, 255, 255);
    doc.text("Transaction History:", 17, contentStartY + 67);

    const tableData = filteredItems.map((item) => {
      const date = new Date(item.date);
      return [
        toDDMMYY(date),
        item.description,
        item.debit > 0 ? `R${item.debit.toFixed(2)}` : "",
        item.credit > 0 ? `R${item.credit.toFixed(2)}` : "",
        `R${item.balance.toFixed(2)}`,
      ];
    });

    (doc as any).autoTable({
      startY: contentStartY + 73,
      head: [["Date", "Description", "Debit", "Credit", "Balance"]],
      body: tableData,
      foot: [["Current Balance", "", "", "", `R${totalBalance.toFixed(2)}`]],
      theme: "striped",
      headStyles: { fillColor: [0, 129, 135], textColor: [255, 255, 255], fontStyle: "bold" },
      footStyles: { fillColor: [0, 129, 135], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [235, 235, 235] },
      columnStyles: {
        0: { cellWidth: 30 },
        1: { cellWidth: 70 },
        2: { cellWidth: 26, halign: "right" },
        3: { cellWidth: 26, halign: "right" },
        4: { cellWidth: 28, halign: "right" },
      },
      styles: { fontSize: 10, cellPadding: 1.8 },
      margin: { left: 15, right: 15 },
    });

    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(
      "This is an official school fees statement. Please retain for your records.",
      105,
      232,
      { align: "center" }
    );

    return doc;
  };

  const downloadPDF = async () => {
    const doc = await generatePDF();
    if (doc) {
      doc.save(`student_statement_${student?.firstName}_${student?.surname}.pdf`);
    }
  };

  const viewPDF = async () => {
    const doc = await generatePDF();
    if (doc) {
      const pdfBlob = doc.output("blob");
      const pdfUrl = URL.createObjectURL(pdfBlob);
      window.open(pdfUrl, "_blank");
      setTimeout(() => URL.revokeObjectURL(pdfUrl), 30000);
    }
  };
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  const filteredItems = filterStatementItems();
  const currentBalance =
    filteredItems.length > 0 ? filteredItems[filteredItems.length - 1].balance : 0;



  return (
    <div className='container mx-auto px-4 py-6 space-y-6'>
      <Link href="/school-fees" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary transition-colors">
        <ChevronLeft className="mr-2 h-4 w-4" />
        School Fees
      </Link>
      <div className="overflow-hidden rounded-xl border shadow-sm">
        <div className="bg-purple-700 px-6 py-5 text-white">
          <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm opacity-90">Angels World Day Care Centre</p>
              <h1 className="text-2xl font-bold">Account Statement</h1>
            </div>
            <div className="text-sm">
              <p className="font-medium">Statement Period</p>
              <p>{startDate || "Start"} - {endDate || "Today"}</p>
            </div>
          </div>
        </div>
        <div className="bg-white px-6 py-5 dark:bg-slate-900">
          {student && (
            <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-2">
              <p><strong>Name:</strong> {student.firstName} {student.surname}</p>
              <p><strong>ID:</strong> {student.$id}</p>
              <p><strong>Address:</strong> {student.address1}</p>
              <p><strong>Date of Birth:</strong> {new Date(student.dateOfBirth).toLocaleDateString()}</p>
              <p><strong>Contact:</strong> {student.p1_phoneNumber}</p>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-[28px] border border-stone-200/80 bg-white/85 p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900/85">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <SlidersHorizontal className="h-5 w-5" />
              <p className="text-xs font-semibold uppercase tracking-[0.2em]">Fee settings</p>
            </div>
            <h2 className="mt-2 text-2xl font-semibold">Registration billing rules</h2>
            <p className="mt-1 text-sm text-stone-500 dark:text-slate-400">
              Registration fees remain payable when school fees are discounted or exempted.
            </p>
          </div>
          {selectedRegistration && (
            <select
              value={selectedRegistrationId}
              onChange={(event) => setSelectedRegistrationId(event.target.value)}
              className="h-11 rounded-2xl border border-stone-200 bg-white px-4 text-sm text-stone-700 shadow-sm outline-none focus:ring-2 focus:ring-emerald-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              aria-label="Registration year"
            >
              {[...studentFees]
                .sort((left, right) => getStudentFeeRegistrationYear(right) - getStudentFeeRegistrationYear(left))
                .map((registration) => (
                  <option key={registration.$id} value={registration.$id}>
                    {getStudentFeeRegistrationYear(registration)} registration
                  </option>
                ))}
            </select>
          )}
        </div>

        {!selectedRegistration ? (
          <div className="rounded-2xl border border-dashed border-stone-300 px-4 py-10 text-center text-sm text-stone-500 dark:border-slate-700 dark:text-slate-400">
            This student does not have a fee registration to edit.
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="feeStartDate">Student start date</Label>
                <Input
                  id="feeStartDate"
                  type="date"
                  value={feeSettings.startDate}
                  onChange={(event) => setFeeSettings((current) => ({ ...current, startDate: event.target.value }))}
                  className="mt-2"
                />
              </div>
              <div>
                <Label htmlFor="feeEndDate">Student end date</Label>
                <Input
                  id="feeEndDate"
                  type="date"
                  value={feeSettings.endDate}
                  onChange={(event) => setFeeSettings((current) => ({ ...current, endDate: event.target.value }))}
                  className="mt-2"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="discountType">Discount type</Label>
                <select
                  id="discountType"
                  value={feeSettings.discountType}
                  onChange={(event) => setFeeSettings((current) => ({
                    ...current,
                    discountType: event.target.value as FeeSettingsForm['discountType'],
                    discountValue: event.target.value === 'none' ? 0 : current.discountValue,
                  }))}
                  className="mt-2 h-11 w-full rounded-2xl border border-stone-200 bg-white px-4 text-sm text-stone-700 shadow-sm outline-none focus:ring-2 focus:ring-emerald-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  <option value="none">No discount</option>
                  <option value="percentage">Percentage discount</option>
                  <option value="amount">Fixed amount discount</option>
                </select>
              </div>
              <div>
                <Label htmlFor="discountValue">
                  {feeSettings.discountType === 'percentage' ? 'Discount percentage' : 'Discount amount'}
                </Label>
                <Input
                  id="discountValue"
                  type="number"
                  min="0"
                  max={feeSettings.discountType === 'percentage' ? 100 : undefined}
                  step={feeSettings.discountType === 'percentage' ? 1 : 0.01}
                  value={feeSettings.discountValue}
                  disabled={feeSettings.discountType === 'none' || feeSettings.fullExemption || feeSettings.competitionWinner}
                  onChange={(event) => setFeeSettings((current) => ({ ...current, discountValue: Number(event.target.value) || 0 }))}
                  className="mt-2"
                />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-stone-200/80 bg-stone-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/45">
                <Checkbox
                  checked={feeSettings.fullExemption}
                  onCheckedChange={(checked) => setFeeSettings((current) => ({ ...current, fullExemption: checked === true }))}
                  className="mt-0.5 border-emerald-600 data-[state=checked]:bg-emerald-600"
                />
                <span>
                  <span className="block text-sm font-semibold">Full school-fee exemption</span>
                  <span className="mt-1 block text-xs text-stone-500 dark:text-slate-400">Waives every monthly fee for this registration period.</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-stone-200/80 bg-stone-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/45">
                <Checkbox
                  checked={feeSettings.competitionWinner}
                  onCheckedChange={(checked) => setFeeSettings((current) => ({ ...current, competitionWinner: checked === true }))}
                  className="mt-0.5 border-amber-600 data-[state=checked]:bg-amber-500"
                />
                <span>
                  <span className="block text-sm font-semibold">Competition winner</span>
                  <span className="mt-1 block text-xs text-stone-500 dark:text-slate-400">Waives school fees while keeping the registration fee payable.</span>
                </span>
              </label>
            </div>

            {feeSettings.competitionWinner && (
              <div>
                <Label htmlFor="competitionTitle">Competition or award name</Label>
                <Input
                  id="competitionTitle"
                  value={feeSettings.competitionTitle}
                  onChange={(event) => setFeeSettings((current) => ({ ...current, competitionTitle: event.target.value }))}
                  placeholder="e.g. 2026 School Competition"
                  className="mt-2"
                />
              </div>
            )}

            <div>
              <Label>Exempt specific months</Label>
              <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">Select individual months when only part of the year is exempted.</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {SCHOOL_MONTHS.map((month) => {
                  const disabled = feeSettings.fullExemption || feeSettings.competitionWinner || !feeBudget?.billingMonths.includes(month);
                  return (
                    <label key={month} className="flex items-center gap-2 rounded-xl border border-stone-200/80 px-3 py-2 text-sm dark:border-slate-700">
                      <Checkbox
                        checked={feeSettings.exemptedMonths.includes(month)}
                        disabled={disabled}
                        onCheckedChange={(checked) => toggleExemptedMonth(month, checked === true)}
                        className="border-emerald-600 data-[state=checked]:bg-emerald-600"
                      />
                      <span className={disabled ? 'text-stone-400 dark:text-slate-600' : ''}>{month.slice(0, 3)}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <Label htmlFor="registrationNotes">Account notes</Label>
              <textarea
                id="registrationNotes"
                value={feeSettings.registrationNotes}
                onChange={(event) => setFeeSettings((current) => ({ ...current, registrationNotes: event.target.value }))}
                rows={3}
                placeholder="Reason for the discount or exemption"
                className="mt-2 w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm text-stone-700 shadow-sm outline-none focus:ring-2 focus:ring-emerald-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {feeBudget && (
              <div className="grid gap-3 rounded-2xl border border-emerald-200/70 bg-emerald-50/60 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/20 sm:grid-cols-2 lg:grid-cols-4">
                <div><p className="text-xs text-stone-500 dark:text-slate-400">Billing months</p><p className="mt-1 text-xl font-semibold">{feeBudget.billingMonths.length}</p></div>
                <div><p className="text-xs text-stone-500 dark:text-slate-400">Billable months</p><p className="mt-1 text-xl font-semibold">{feeBudget.billableMonthCount}</p></div>
                <div><p className="text-xs text-stone-500 dark:text-slate-400">Monthly fees after rules</p><p className="mt-1 text-xl font-semibold">{formatCurrency(feeBudget.netMonthlyFees)}</p></div>
                <div><p className="text-xs text-stone-500 dark:text-slate-400">New total budget</p><p className="mt-1 text-xl font-semibold text-emerald-800 dark:text-emerald-200">{formatCurrency(feeBudget.totalFees)}</p></div>
              </div>
            )}

            <div className="flex justify-end">
              <Button onClick={saveFeeSettings} disabled={isSavingFeeSettings}>
                <Save className="mr-2 h-4 w-4" />
                {isSavingFeeSettings ? 'Saving…' : 'Save fee settings'}
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <h2 className="mb-4 text-lg font-semibold">Statement Summary</h2>
        <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="startDate" className="block text-sm font-medium text-gray-700">Start Date</label>
            <Input
              type="date"
              id="startDate"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <label htmlFor="endDate" className="block text-sm font-medium text-gray-700">End Date</label>
            <Input
              type="date"
              id="endDate"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1"
            />
          </div>
        </div>
        <div className="mb-6 flex flex-wrap gap-3">
          <Button onClick={downloadPDF}>
            Download PDF
          </Button>
          <Button onClick={viewPDF} variant="outline">
            <FileText className="mr-2 h-4 w-4" />
            View PDF
          </Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Debit</TableHead>
              <TableHead>Credit</TableHead>
              <TableHead>Balance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredItems.map((item, index) => (
              <TableRow key={index}>
                <TableCell>{new Date(item.date).toLocaleDateString()}</TableCell>
                <TableCell>{item.description}</TableCell>
                <TableCell>{item.debit > 0 ? `R ${item.debit.toFixed(2)}` : ""}</TableCell>
                <TableCell>{item.credit > 0 ? `R ${item.credit.toFixed(2)}` : ""}</TableCell>
                <TableCell>R {item.balance.toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={4}>Current Balance</TableCell>
              <TableCell>
                R {currentBalance.toFixed(2)}
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    </div>
  );
};

export default StudentInvoice;
