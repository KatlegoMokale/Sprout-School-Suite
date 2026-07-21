"use client"

import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  FileUp,
  Upload,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  Trash2,
} from "lucide-react"
import { Progress } from "@/components/ui/progress"
import { toast } from "@/hooks/use-toast"
import { readSheet, type SheetData, type CellValue } from "read-excel-file/browser"

interface ParsedTransaction {
  firstName: string
  surname: string
  className?: string
  amount: number
  paymentMethod: string
  paymentDate: string
  transactionType: "registration" | "re-registration" | "school-fees"
  sourceFullName?: string
  dateOfBirth?: string
  importSource?: "sfees-workbook"
  importYear?: number
  importPeriod?: string
}

interface ParsedRegistrationUpdate {
  firstName: string
  surname: string
  sourceFullName: string
  dateOfBirth: string
  registrationDate: string
  enrollmentStartDate: string
  registrationYear: number
  competitionWinner: boolean
  fullExemption: boolean
  exemptedMonths: string[]
}

interface ParsedStatusMarker {
  firstName: string
  surname: string
  message: string
}

interface ImportResult {
  transaction: ParsedTransaction
  studentId?: string
  studentName?: string
  status: "success" | "error" | "warning" | "info"
  message: string
}

type Delimiter = ";" | ","

interface ParseCSVOutput {
  transactions: ParsedTransaction[]
  markers: ParsedStatusMarker[]
  registrationUpdates: ParsedRegistrationUpdate[]
}

interface TransactionImportProps {
  students: any[]
  onImportComplete?: () => Promise<void> | void
}

export default function TransactionImport({ students, onImportComplete }: TransactionImportProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [delimiter, setDelimiter] = useState<Delimiter>(";")
  const [selectedImportYear, setSelectedImportYear] = useState(new Date().getFullYear())
  const [importResults, setImportResults] = useState<ImportResult[]>([])
  const [pendingTransactions, setPendingTransactions] = useState<ParsedTransaction[]>([])
  const [pendingMarkers, setPendingMarkers] = useState<ParsedStatusMarker[]>([])
  const [pendingRegistrationUpdates, setPendingRegistrationUpdates] = useState<ParsedRegistrationUpdate[]>([])
  const [mode, setMode] = useState<"idle" | "preview" | "imported">("idle")
  const [isLoading, setIsLoading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const parseCSVLine = (line: string, selectedDelimiter: Delimiter): string[] => {
    const result: string[] = []
    let current = ""
    let inQuotes = false

    for (let i = 0; i < line.length; i++) {
      const char = line[i]
      if (char === '"') {
        if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = !inQuotes
        }
      } else if (char === selectedDelimiter && !inQuotes) {
        result.push(current.trim())
        current = ""
      } else {
        current += char
      }
    }

    result.push(current.trim())
    return result
  }

  const parseAmount = (raw: string): number => {
    const trimmed = raw.trim()
    if (!trimmed) return 0

    const datePattern = /\d{1,4}[\/-]\d{1,2}[\/-]\d{1,4}/
    const dateMatch = trimmed.match(datePattern)

    // In statement cells like "R1200 27/12/25", only parse the amount part before the date.
    const amountPart = dateMatch
      ? trimmed.slice(0, dateMatch.index).trim()
      : trimmed

    const stripped = amountPart
      .replace(/R/gi, "")
      .replace(/\s+/g, "")
      .replace(/[^0-9,.-]/g, "")

    if (!stripped) return 0

    let normalized = stripped
    if (normalized.includes(",") && normalized.includes(".")) {
      normalized = normalized.replace(/,/g, "")
    } else if (normalized.includes(",")) {
      normalized = normalized.replace(/,/g, ".")
    }

    const parts = normalized.split(".")
    if (parts.length > 2) {
      normalized = `${parts.slice(0, -1).join("")}.${parts[parts.length - 1]}`
    }

    const amount = parseFloat(normalized)
    return Number.isFinite(amount) ? amount : 0
  }

  const normalizeDate = (raw: string): string => {
    const value = raw.trim()
    if (!value) return ""

    const separator = value.includes("/") ? "/" : value.includes("-") ? "-" : ""
    if (!separator) return value

    const parts = value.split(separator).map((item) => item.trim())
    if (parts.length !== 3) return value

    const [a, b, c] = parts
    if (a.length === 4) {
      return `${a}-${b.padStart(2, "0")}-${c.padStart(2, "0")}`
    }

    const year = c.length === 2 ? `20${c}` : c
    return `${year}-${b.padStart(2, "0")}-${a.padStart(2, "0")}`
  }

  const parseCellDate = (cell: string): string => {
    const dateMatch = cell.match(/(\d{1,4}[\/-]\d{1,2}[\/-]\d{1,4})/)
    return dateMatch ? normalizeDate(dateMatch[1]) : ""
  }

  const formatDate = (value: CellValue | null): string => {
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      const year = value.getFullYear()
      const month = String(value.getMonth() + 1).padStart(2, "0")
      const day = String(value.getDate()).padStart(2, "0")
      return `${year}-${month}-${day}`
    }

    return normalizeDate(String(value ?? ""))
  }

  const normalizeComparableDate = (value: unknown): string => {
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      const year = value.getFullYear()
      const month = String(value.getMonth() + 1).padStart(2, "0")
      const day = String(value.getDate()).padStart(2, "0")
      return `${year}-${month}-${day}`
    }

    const raw = String(value ?? "").trim()
    const isoDate = raw.match(/^(\d{4}-\d{2}-\d{2})/)
    return isoDate ? isoDate[1] : normalizeDate(raw)
  }

  const normalizeHeader = (value: CellValue | null) =>
    String(value ?? "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "")

  const normalizeIdentity = (value: string) =>
    value
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .replace(/\s+/g, " ")

  const parseSFeesWorkbook = (rows: SheetData, importYear: number): ParseCSVOutput => {
    const transactions: ParsedTransaction[] = []
    const markers: ParsedStatusMarker[] = []
    const registrationUpdates: ParsedRegistrationUpdate[] = []
    const headerRowIndex = rows.findIndex((row) => {
      const headers = row.map((cell) => String(cell ?? "").trim().toUpperCase())
      return headers.includes("SURNAME") && headers.includes("NAMES") && headers.some((header) => header.includes("REG"))
    })

    if (headerRowIndex < 0) {
      throw new Error('The "SFees" worksheet does not contain the expected SURNAME, NAMES and REG-FEE columns.')
    }

    const headers = rows[headerRowIndex].map((cell) => String(cell ?? "").trim().toUpperCase())
    const surnameIndex = headers.indexOf("SURNAME")
    const namesIndex = headers.indexOf("NAMES")
    const dobIndex = rows[headerRowIndex].findIndex((cell) => {
      const header = normalizeHeader(cell)
      return header === "DOB" || header.includes("DATEOFBIRTH")
    })
    const registrationIndex = headers.findIndex((header) => header.includes("REG"))
    const monthIndexes = headers
      .map((header, index) => ({ header, index }))
      .filter(({ header }) => ["JAN", "FEB", "MAR", "APR", "MAY", "JUNE", "JULY", "AUGUST", "SEPT", "OCT", "NOV", "DEC"].includes(header))
    const monthNumberByHeader: Record<string, number> = {
      JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUNE: 6,
      JULY: 7, AUGUST: 8, SEPT: 9, OCT: 10, NOV: 11, DEC: 12,
    }
    const monthNameByHeader: Record<string, string> = {
      JAN: "January", FEB: "February", MAR: "March", APR: "April",
      MAY: "May", JUNE: "June", JULY: "July", AUGUST: "August",
      SEPT: "September", OCT: "October", NOV: "November", DEC: "December",
    }
    const noteMonthNumbers: Record<string, number> = {
      JAN: 1, JANUARY: 1, FEB: 2, FEBRUARY: 2, MAR: 3, MARCH: 3,
      APR: 4, APRIL: 4, MAY: 5, JUN: 6, JUNE: 6, JUL: 7, JULY: 7,
      AUG: 8, AUGUST: 8, SEP: 9, SEPT: 9, SEPTEMBER: 9, OCT: 10,
      OCTOBER: 10, NOV: 11, NOVEMBER: 11, DEC: 12, DECEMBER: 12,
    }

    for (const row of rows.slice(headerRowIndex + 1)) {
      const surname = String(row[surnameIndex] ?? "").trim()
      const names = String(row[namesIndex] ?? "").trim()
      if (!surname || !names) continue

      const firstName = names.split(/\s+/)[0]
      const sourceFullName = `${names} ${surname}`.trim()
      const dateOfBirth = dobIndex >= 0 ? formatDate(row[dobIndex]) : ""
      const registrationCell = String(row[registrationIndex] ?? "").trim()
      const registrationDate = parseCellDate(registrationCell)
      const registrationAmount = parseAmount(registrationCell)
      let enrollmentStartDate = ""
      let competitionWinner = false
      let fullExemption = false
      const exemptedMonths: string[] = []

      for (const { header, index } of monthIndexes) {
        const cell = String(row[index] ?? "").trim()
        if (!cell) continue

        const amount = parseAmount(cell)
        const paymentDate = parseCellDate(cell)
        const upperCell = cell.toUpperCase()
        const startNote = cell.toUpperCase().match(/START\s+([A-Z]+)(?:\s+(\d{1,2}))?/)

        if (upperCell.includes("COMPETITION") || upperCell.includes("COPMPETITION")) {
          competitionWinner = true
        }
        if (upperCell.includes("EXEMPT")) {
          exemptedMonths.push(monthNameByHeader[header])
          if (upperCell.includes("FULL YEAR") || upperCell.includes("WHOLE YEAR")) {
            fullExemption = true
          }
        }

        if (!enrollmentStartDate && startNote) {
          const month = noteMonthNumbers[startNote[1]] || monthNumberByHeader[header]
          const day = Math.min(31, Math.max(1, Number(startNote[2]) || 1))
          enrollmentStartDate = `${importYear}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
        }

        if (amount > 0 && paymentDate) {
          if (!enrollmentStartDate) {
            const month = monthNumberByHeader[header]
            enrollmentStartDate = `${importYear}-${String(month).padStart(2, "0")}-01`
          }
          transactions.push({
            firstName,
            surname,
            sourceFullName,
            dateOfBirth,
            amount,
            paymentMethod: "SFees workbook import",
            paymentDate,
            transactionType: "school-fees",
            importSource: "sfees-workbook",
            importYear,
            importPeriod: String(monthNumberByHeader[header]),
          })
        } else if (amount > 0 && !paymentDate) {
          markers.push({ firstName, surname, message: `Skipped ${header} amount because no payment date was present.` })
        }
      }

      if (registrationAmount > 0 && registrationDate) {
        transactions.push({
          firstName,
          surname,
          sourceFullName,
          dateOfBirth,
          amount: registrationAmount,
          paymentMethod: "SFees workbook import",
          paymentDate: registrationDate,
          transactionType: "registration",
          importSource: "sfees-workbook",
          importYear,
          importPeriod: "REGISTRATION",
        })
      } else if (registrationAmount > 0 && !registrationDate) {
        markers.push({ firstName, surname, message: "Skipped registration amount because no payment date was present." })
      }

      if (registrationDate || enrollmentStartDate || competitionWinner || fullExemption || exemptedMonths.length > 0) {
        registrationUpdates.push({
          firstName,
          surname,
          sourceFullName,
          dateOfBirth,
          registrationDate,
          enrollmentStartDate,
          registrationYear: importYear,
          competitionWinner,
          fullExemption,
          exemptedMonths,
        })
      }
    }

    return { transactions, markers, registrationUpdates }
  }

  const parseCSV = (content: string, selectedDelimiter: Delimiter): ParseCSVOutput => {
    const lines = content.split(/\r?\n/).filter((line) => line.trim() !== "")
    const transactions: ParsedTransaction[] = []
    const markers: ParsedStatusMarker[] = []
    if (lines.length === 0) return { transactions, markers, registrationUpdates: [] }

    const parsedLines = lines.map((line) => parseCSVLine(line, selectedDelimiter))
    const firstRow = parsedLines[0].map((value) => value.toLowerCase().trim())
    const isStatementHeader = firstRow.includes("surname") && (firstRow.includes("names") || firstRow.includes("name"))
    const hasHeader = firstRow.some((value) =>
      [
        "first name",
        "firstname",
        "surname",
        "names",
        "name",
        "amount",
        "payment",
        "transaction type",
        "reg- fee",
        "reg-fee",
      ].includes(value)
    )

    const dataRows = hasHeader ? parsedLines.slice(1) : parsedLines

    const headerIndex = (labels: string[]) => {
      if (!hasHeader) return -1
      return firstRow.findIndex((header) => labels.includes(header))
    }

    const firstNameIndex = headerIndex(["first name", "firstname"])
    const surnameIndex = headerIndex(["surname", "last name", "lastname"])
    const classIndex = headerIndex(["class", "class name"])
    const amountIndex = headerIndex(["amount"])
    const methodIndex = headerIndex(["payment method", "method"])
    const dateIndex = headerIndex(["payment date", "date"])
    const typeIndex = headerIndex(["transaction type", "type"])

    for (const columns of dataRows) {
      if (!columns.some((value) => value.trim() !== "")) continue

      const looksLikeSimpleLayout =
        (firstNameIndex >= 0 && surnameIndex >= 0 && amountIndex >= 0) || columns.length <= 8

      if (looksLikeSimpleLayout) {
        const firstName = (firstNameIndex >= 0 ? columns[firstNameIndex] : columns[0] || "").trim()
        const surname = (surnameIndex >= 0 ? columns[surnameIndex] : columns[1] || "").trim()
        const className = (classIndex >= 0 ? columns[classIndex] : columns[2] || "").trim()
        const amount = parseAmount(amountIndex >= 0 ? columns[amountIndex] || "" : columns[3] || "")
        const paymentDate = normalizeDate(dateIndex >= 0 ? columns[dateIndex] || "" : columns[5] || "")
        const paymentMethod = (methodIndex >= 0 ? columns[methodIndex] : columns[4] || "").trim() || "CSV Import"
        const rawType = (typeIndex >= 0 ? columns[typeIndex] : columns[6] || "").toLowerCase().trim()

        if (!firstName || !surname || amount <= 0) continue
        if (!paymentDate) {
          markers.push({
            firstName,
            surname,
            message: "Skipped payment row with missing payment date.",
          })
          continue
        }

        transactions.push({
          firstName,
          surname,
          className,
          amount,
          paymentMethod,
          paymentDate,
          transactionType:
            rawType === "registration"
              ? "registration"
              : rawType === "re-registration"
              ? "re-registration"
              : "school-fees",
        })

        continue
      }

      const hasStudentNumber = /^\d+$/.test((columns[0] || "").trim())
      const firstName = (
        hasStudentNumber
          ? columns[isStatementHeader ? 2 : 1]
          : columns[isStatementHeader ? 1 : 0] || ""
      ).trim()
      const surname = (
        hasStudentNumber
          ? columns[isStatementHeader ? 1 : 2]
          : columns[isStatementHeader ? 0 : 1] || ""
      ).trim()
      const paymentStartIndex = hasStudentNumber ? 6 : 5

      if (!firstName || !surname || columns.length <= paymentStartIndex) continue

      const statusCount: Record<string, number> = {}

      for (let i = paymentStartIndex; i < columns.length; i++) {
        const cell = (columns[i] || "").trim()
        if (!cell) continue

        const upper = cell.toUpperCase()

        if (upper.includes("EXEMPTED 1M")) {
          statusCount["EXEMPTED 1M"] = (statusCount["EXEMPTED 1M"] || 0) + 1
          continue
        }
        if (upper.includes("EXEMPTED")) {
          statusCount["EXEMPTED"] = (statusCount["EXEMPTED"] || 0) + 1
          continue
        }
        if (upper.includes("COMPETITION") || upper.includes("COPMPETITION")) {
          statusCount["COMPETITION"] = (statusCount["COMPETITION"] || 0) + 1
          continue
        }
        if (upper.includes("PAID W/YEAR") || upper.includes("PAID W YEAR")) {
          statusCount["PAID W/YEAR"] = (statusCount["PAID W/YEAR"] || 0) + 1
          continue
        }
        if (upper.startsWith("START")) {
          statusCount["START MONTH NOTE"] = (statusCount["START MONTH NOTE"] || 0) + 1
          continue
        }

        const amount = parseAmount(cell)
        if (amount <= 0) continue
        const paymentDate = parseCellDate(cell)

        if (!paymentDate) {
          markers.push({
            firstName,
            surname,
            message: `Skipped amount "${cell}" because payment date was not detected.`,
          })
          continue
        }

        transactions.push({
          firstName,
          surname,
          className: "",
          amount,
          paymentMethod: "CSV Import",
          paymentDate,
          transactionType: "school-fees",
        })
      }

      Object.entries(statusCount).forEach(([status, count]) => {
        markers.push({
          firstName,
          surname,
          message: `Detected ${status} (${count} cell${count > 1 ? "s" : ""}) - no payment transaction created.`,
        })
      })
    }

    return { transactions, markers, registrationUpdates: [] }
  }

  const matchStudent = (record: { firstName: string; surname: string; sourceFullName?: string; dateOfBirth?: string }) => {
    if (!record.sourceFullName) {
      return students.find(
        (student) =>
          normalizeIdentity(student.firstName || "") === normalizeIdentity(record.firstName) &&
          normalizeIdentity(student.surname || "") === normalizeIdentity(record.surname)
      )
    }

    const sourceName = normalizeIdentity(record.sourceFullName)
    const sourceDateOfBirth = normalizeComparableDate(record.dateOfBirth)
    const sourceTokens = new Set(sourceName.split(" ").filter(Boolean))
    const scored = students
      .map((student) => {
        const studentName = normalizeIdentity(`${student.firstName || ""} ${student.secondName || ""} ${student.surname || ""}`)
        const studentTokens = new Set(studentName.split(" ").filter(Boolean))
        const commonTokens = [...sourceTokens].filter((token) => studentTokens.has(token)).length
        const tokenCoverage = commonTokens / Math.max(1, Math.min(sourceTokens.size, studentTokens.size))
        let score = sourceName === studentName ? 1 : tokenCoverage * 0.65
        if (sourceDateOfBirth && normalizeComparableDate(student.dateOfBirth) === sourceDateOfBirth) score += 0.4
        return { student, score }
      })
      .sort((left, right) => right.score - left.score)

    if (!scored[0] || scored[0].score < 0.95) return undefined
    if (scored[1] && scored[0].score - scored[1].score < 0.1) return undefined
    return scored[0].student
  }

  const mapMarkersToResults = (markers: ParsedStatusMarker[]): ImportResult[] => {
    return markers.map((marker) => {
      const matchedStudent = matchStudent(marker)
      return {
        transaction: {
          firstName: marker.firstName,
          surname: marker.surname,
          className: "",
          amount: 0,
          paymentMethod: "CSV Marker",
          paymentDate: "",
          transactionType: "school-fees",
        },
        studentId: matchedStudent?.$id,
        studentName: matchedStudent ? `${matchedStudent.firstName} ${matchedStudent.surname}` : undefined,
        status: "info",
        message: marker.message,
      }
    })
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setFile(e.target.files[0])
      setImportResults([])
      setPendingTransactions([])
      setPendingMarkers([])
      setPendingRegistrationUpdates([])
      setMode("idle")
    }
  }

  const handlePreview = async () => {
    if (!file) return

    setIsLoading(true)
    setUploadProgress(0)

    try {
      const isWorkbook = file.name.toLowerCase().endsWith(".xlsx")
      const parsed = isWorkbook
        ? parseSFeesWorkbook(await readSheet(file, "SFees"), selectedImportYear)
        : parseCSV(await file.text(), delimiter)
      const { transactions, markers, registrationUpdates } = parsed

      if (transactions.length === 0 && markers.length === 0 && registrationUpdates.length === 0) {
        toast({
          title: "No Preview Records",
          description: "No valid payment rows or status markers were found in the file.",
          variant: "destructive",
        })
        setIsLoading(false)
        return
      }

      const results: ImportResult[] = [...mapMarkersToResults(markers)]
      registrationUpdates.forEach((update) => {
        const matchedStudent = matchStudent(update)
        results.push({
          transaction: {
            firstName: update.firstName,
            surname: update.surname,
            sourceFullName: update.sourceFullName,
            dateOfBirth: update.dateOfBirth,
            amount: 0,
            paymentMethod: "SFees date update",
            paymentDate: update.registrationDate,
            transactionType: "registration",
          },
          studentId: matchedStudent?.$id,
          studentName: matchedStudent ? `${matchedStudent.firstName} ${matchedStudent.surname}` : undefined,
          status: matchedStudent ? "success" : "warning",
          message: matchedStudent
            ? `Ready to store registration date ${update.registrationDate || "-"} and start date ${update.enrollmentStartDate || "-"}`
            : `No unambiguous student match for "${update.sourceFullName}"`,
        })
      })
      for (let i = 0; i < transactions.length; i++) {
        const transaction = transactions[i]
        const matchedStudent = matchStudent(transaction)

        if (matchedStudent) {
          results.push({
            transaction,
            studentId: matchedStudent.$id,
            studentName: `${matchedStudent.firstName} ${matchedStudent.surname}`,
            status: "success",
            message: "Ready to import",
          })
        } else {
          results.push({
            transaction,
            status: "warning",
            message: `No student found matching "${transaction.firstName} ${transaction.surname}"`,
          })
        }

        setUploadProgress(((i + 1) / transactions.length) * 100)
      }

      setPendingTransactions(transactions)
      setPendingMarkers(markers)
      setPendingRegistrationUpdates(registrationUpdates)
      setImportResults(results)
      setMode("preview")

      const readyCount = results.filter((result) => result.status === "success").length
      const warningCount = results.filter((result) => result.status === "warning" || result.status === "error").length
      toast({
        title: "Preview Ready",
        description: `Ready: ${readyCount}, Issues: ${warningCount}. Review and confirm import.`,
      })
    } catch (error) {
      toast({
        title: "Preview Error",
        description: error instanceof Error ? error.message : "Failed to parse file",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleImport = async () => {
    if (pendingTransactions.length === 0 && pendingMarkers.length === 0 && pendingRegistrationUpdates.length === 0) {
      toast({
        title: "Run Preview First",
        description: "Preview the file before confirming import.",
        variant: "destructive",
      })
      return
    }

    setIsLoading(true)
    setUploadProgress(0)

    try {
      const results: ImportResult[] = [...mapMarkersToResults(pendingMarkers)]

      for (const update of pendingRegistrationUpdates) {
        const matchedStudent = matchStudent(update)
        const dateResult: ImportResult["transaction"] = {
          firstName: update.firstName,
          surname: update.surname,
          sourceFullName: update.sourceFullName,
          dateOfBirth: update.dateOfBirth,
          amount: 0,
          paymentMethod: "SFees date update",
          paymentDate: update.registrationDate,
          transactionType: "registration",
        }

        if (!matchedStudent) {
          results.push({
            transaction: dateResult,
            status: "warning",
            message: `No unambiguous student match for "${update.sourceFullName}"`,
          })
          continue
        }

        const updateResponse = await fetch(`/api/students/${matchedStudent.$id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(update.registrationDate && { registrationDate: update.registrationDate }),
            ...(update.enrollmentStartDate && { enrollmentStartDate: update.enrollmentStartDate }),
            importSource: "SFees worksheet",
          }),
        })
        const specialCaseResponse = await fetch("/api/student-fees/special-case", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentId: matchedStudent.$id,
            registrationYear: update.registrationYear,
            competitionWinner: update.competitionWinner,
            competitionTitle: update.competitionWinner ? "School competition winner" : "",
            fullExemption: update.fullExemption,
            exemptedMonths: update.exemptedMonths,
          }),
        })
        const specialCaseResult = await specialCaseResponse.json().catch(() => ({}))
        const updateSucceeded = updateResponse.ok && specialCaseResponse.ok
        const specialCaseDescription = update.competitionWinner
          ? "competition winner applied"
          : update.fullExemption
          ? "full-year exemption applied"
          : update.exemptedMonths.length > 0
          ? `exempted months applied: ${update.exemptedMonths.join(", ")}`
          : "special fee rules synchronized"
        results.push({
          transaction: dateResult,
          studentId: matchedStudent.$id,
          studentName: `${matchedStudent.firstName} ${matchedStudent.surname}`,
          status: updateSucceeded ? "success" : "error",
          message: updateSucceeded
            ? `Registration dates updated; ${specialCaseDescription}`
            : specialCaseResult.message || "Failed to update registration dates or special fee rules",
        })
      }

      for (let i = 0; i < pendingTransactions.length; i++) {
        const transaction = pendingTransactions[i]
        const matchedStudent = matchStudent(transaction)

        if (matchedStudent) {
          try {
            const importKey =
              transaction.importSource && transaction.importYear && transaction.importPeriod
                ? [
                    transaction.importSource,
                    transaction.importYear,
                    matchedStudent.$id,
                    transaction.transactionType,
                    transaction.importPeriod,
                  ].join(":")
                : undefined
            const response = await fetch("/api/fee-transactions", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                studentId: matchedStudent.$id,
                amount: transaction.amount,
                paymentMethod: transaction.paymentMethod,
                paymentDate: transaction.paymentDate,
                feeType: transaction.transactionType,
                ...(importKey && {
                  importKey,
                  importSource: transaction.importSource,
                  importYear: transaction.importYear,
                  importPeriod: transaction.importPeriod,
                }),
              }),
            })

            const responseBody = await response.json().catch(() => ({}))

            if (response.ok) {
              const action = responseBody.action || "created"
              results.push({
                transaction,
                studentId: matchedStudent.$id,
                studentName: `${matchedStudent.firstName} ${matchedStudent.surname}`,
                status: action === "unchanged" || action === "linked" ? "info" : "success",
                message: responseBody.message || "Transaction synchronized successfully",
              })
            } else {
              results.push({
                transaction,
                status: response.status === 409 ? "warning" : "error",
                message: responseBody.message || "Failed to synchronize transaction",
              })
            }
          } catch (error) {
            results.push({
              transaction,
              status: "error",
              message: `Error creating transaction: ${error instanceof Error ? error.message : "Unknown error"}`,
            })
          }
        } else {
          results.push({
            transaction,
            status: "warning",
            message: `No student found matching "${transaction.firstName} ${transaction.surname}"`,
          })
        }

        setUploadProgress(((i + 1) / pendingTransactions.length) * 100)
      }

      setImportResults(results)
      setMode("imported")
      await onImportComplete?.()

      const successCount = results.filter((result) => result.status === "success").length
      const warningCount = results.filter((result) => result.status === "warning").length
      const infoCount = results.filter((result) => result.status === "info").length
      const errorCount = results.filter((result) => result.status === "error").length

      toast({
        title: "Import Complete",
        description: `Success: ${successCount}, Warnings: ${warningCount}, Info: ${infoCount}, Errors: ${errorCount}`,
        variant: successCount > 0 ? "default" : "destructive",
      })
    } catch (error) {
      toast({
        title: "Import Error",
        description: error instanceof Error ? error.message : "Failed to import",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleReset = () => {
    setFile(null)
    setImportResults([])
    setPendingTransactions([])
    setPendingMarkers([])
    setPendingRegistrationUpdates([])
    setMode("idle")
    setUploadProgress(0)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  const successCount = importResults.filter((result) => result.status === "success").length
  const infoCount = importResults.filter((result) => result.status === "info").length
  const issueCount = importResults.filter((result) => result.status === "warning" || result.status === "error").length
  const totalCount = importResults.length
  const readyToImportCount =
    mode === "preview"
      ? pendingTransactions.filter((transaction) => Boolean(matchStudent(transaction))).length +
        pendingRegistrationUpdates.filter((update) => Boolean(matchStudent(update))).length
      : 0
  const importYearOptions = Array.from(
    { length: 7 },
    (_, index) => new Date().getFullYear() - 2 + index
  )

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <FileUp className="h-4 w-4" />
          Import Transactions
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[92vw] min-w-0 max-w-3xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Import Transaction Records</DialogTitle>
          <DialogDescription>
            Choose the school year explicitly. Payment dates remain unchanged, including payments made in the previous year for the selected school year.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {importResults.length === 0 && (
            <div className="space-y-4">
              <div className="rounded-md border bg-blue-50 p-3">
                <label htmlFor="import-year" className="text-sm font-medium">
                  School Year for this Import
                </label>
                <select
                  id="import-year"
                  value={selectedImportYear}
                  onChange={(event) => setSelectedImportYear(Number(event.target.value))}
                  className="mt-2 h-10 w-full rounded-md border border-input bg-white px-3 text-sm md:w-[220px]"
                  disabled={isLoading}
                >
                  {importYearOptions.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-muted-foreground">
                  Example: select 2026 even when a parent paid the registration fee during 2025.
                </p>
              </div>
              <div>
                <label htmlFor="file-input" className="text-sm font-medium">
                  Select SFees Workbook or CSV File
                </label>
                <div className="mt-2 grid grid-cols-1 md:grid-cols-[180px_1fr_auto] gap-2">
                  <select
                    value={delimiter}
                    onChange={(e) => setDelimiter(e.target.value as Delimiter)}
                    className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                    disabled={isLoading || Boolean(file?.name.toLowerCase().endsWith(".xlsx"))}
                  >
                    <option value=";">Delimiter: ;</option>
                    <option value=",">Delimiter: ,</option>
                  </select>
                  <input
                    ref={fileInputRef}
                    id="file-input"
                    type="file"
                    accept=".xlsx,.csv,.txt"
                    onChange={handleFileSelect}
                    className="flex-1 text-sm"
                  />
                  <Button onClick={handlePreview} disabled={!file || isLoading} className="gap-2">
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Previewing...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" />
                        Preview
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <Alert className="bg-blue-50 border-blue-200">
                <AlertTriangle className="h-4 w-4 text-blue-600" />
                <AlertTitle className="text-blue-900">Supported Import Patterns</AlertTitle>
                <AlertDescription className="text-blue-800 text-sm mt-1">
                  Supports the SFees worksheet from an Excel workbook, simple CSV columns, and monthly statement CSV rows.
                  SFees imports store the REG-FEE payment date as the registration date and use the first dated monthly amount or START month note as the enrollment start.
                  Special markers `EXEMPTED`, `EXEMPTED 1M`, `COMPETITION`, and `PAID W/YEAR` are detected and logged as warnings (no payment transaction is created from marker-only cells).
                </AlertDescription>
              </Alert>
            </div>
          )}

          {isLoading && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>{mode === "preview" ? "Importing transactions..." : "Preparing preview..."}</span>
                <span>{Math.round(uploadProgress)}%</span>
              </div>
              <Progress value={uploadProgress} className="h-2" />
            </div>
          )}

          {importResults.length > 0 && (
            <div className="space-y-4">
              {mode === "preview" && (
                <Alert className="bg-amber-50 border-amber-200">
                  <AlertTriangle className="h-4 w-4 text-amber-700" />
                  <AlertTitle className="text-amber-900">Dry Run Preview</AlertTitle>
                  <AlertDescription className="text-amber-800 text-sm mt-1">
                    No transactions have been saved yet. Review the rows below, then click Confirm Import.
                  </AlertDescription>
                </Alert>
              )}

              <div className="flex justify-between items-center">
                <div>
                  <p className="text-sm font-medium">
                    {mode === "preview"
                      ? `Preview Results: ${readyToImportCount} ready, ${issueCount} issue(s), ${infoCount} info`
                      : `Import Results: ${successCount} / ${totalCount} successful (${issueCount} issues, ${infoCount} info)`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {mode === "preview" && (
                    <Button
                      size="sm"
                      onClick={handleImport}
                      disabled={isLoading || readyToImportCount === 0}
                      className="gap-2"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Importing...
                        </>
                      ) : (
                        "Confirm Import"
                      )}
                    </Button>
                  )}
                  <Button variant="outline" size="sm" onClick={handleReset} className="gap-2">
                    <Trash2 className="h-4 w-4" />
                    Clear
                  </Button>
                </div>
              </div>

              <ScrollArea className="h-[400px] border rounded-lg p-4">
                <Table className="text-xs">
                  <TableHeader className="sticky top-0 bg-white">
                    <TableRow>
                      <TableHead>Student Name</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Payment Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Message</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {importResults.map((result, idx) => (
                      <TableRow
                        key={idx}
                        className={
                          result.status === "success"
                            ? "bg-green-50"
                            : result.status === "warning"
                            ? "bg-yellow-50"
                            : result.status === "info"
                            ? "bg-slate-50"
                            : "bg-red-50"
                        }
                      >
                        <TableCell className="font-medium">
                          {result.studentName || `${result.transaction.firstName} ${result.transaction.surname}`}
                        </TableCell>
                        <TableCell>{result.transaction.amount > 0 ? result.transaction.amount : "-"}</TableCell>
                        <TableCell>{result.transaction.paymentDate || "-"}</TableCell>
                        <TableCell>{result.transaction.transactionType}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              result.status === "success"
                                ? "default"
                                : result.status === "warning" || result.status === "info"
                                ? "secondary"
                                : "destructive"
                            }
                            className="gap-1"
                          >
                            {result.status === "success" && <CheckCircle2 className="h-3 w-3" />}
                            {result.status === "warning" && <AlertTriangle className="h-3 w-3" />}
                            {result.status === "info" && <AlertTriangle className="h-3 w-3" />}
                            {result.status === "error" && <XCircle className="h-3 w-3" />}
                            {result.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{result.message}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setIsOpen(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
