"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select1,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue1,
} from "@/components/ui/select"
import { getStudentFeeRegistrationYear, IStudent, IStudentFeesSchema, ISchoolFees } from "@/lib/utils"
import { toast } from "@/hooks/use-toast"

interface QuickRegistrationBoardProps {
  students: IStudent[]
  studentSchoolFees: IStudentFeesSchema[]
  onRefresh: () => Promise<void> | void
}

interface IClassOption {
  $id: string
  name: string
}

export default function QuickRegistrationBoard({
  students,
  studentSchoolFees,
  onRefresh,
}: QuickRegistrationBoardProps) {
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear())
  const [plans, setPlans] = useState<ISchoolFees[]>([])
  const [selectedPlanId, setSelectedPlanId] = useState<string>("")
  const [classes, setClasses] = useState<IClassOption[]>([])
  const [selectedClassId, setSelectedClassId] = useState<string>("all")
  const [selectedAge, setSelectedAge] = useState<string>("all")
  const [search, setSearch] = useState("")
  const [assignmentClassId, setAssignmentClassId] = useState<string>("")
  const [draggingStudentId, setDraggingStudentId] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([])
  const [optimisticRegisteredStudentIds, setOptimisticRegisteredStudentIds] = useState<string[]>([])

  useEffect(() => {
    const loadPlans = async () => {
      try {
        const response = await fetch("/api/school-fees")
        if (!response.ok) throw new Error("Failed to fetch school fees plans")
        const data = await response.json()
        setPlans(data)
      } catch (error) {
        toast({
          title: "Error",
          description: "Could not load school fee plans.",
          variant: "destructive",
        })
      }
    }

    loadPlans()
  }, [])

  useEffect(() => {
    const loadClasses = async () => {
      try {
        const response = await fetch("/api/class")
        if (!response.ok) throw new Error("Failed to fetch classes")
        const data = await response.json()
        setClasses(data)
      } catch (error) {
        toast({
          title: "Error",
          description: "Could not load classes.",
          variant: "destructive",
        })
      }
    }

    loadClasses()
  }, [])

  const yearPlans = useMemo(
    () => plans.filter((plan) => plan.year === selectedYear),
    [plans, selectedYear]
  )

  const registeredStudentIdsForYear = useMemo(() => {
    const registeredIds = studentSchoolFees
      .filter((fee) => getStudentFeeRegistrationYear(fee) === selectedYear)
      .map((fee) => fee.studentId)

    return new Set([...registeredIds, ...optimisticRegisteredStudentIds])
  }, [studentSchoolFees, selectedYear, optimisticRegisteredStudentIds])

  useEffect(() => {
    if (yearPlans.length === 0) {
      setSelectedPlanId("")
      return
    }

    if (!yearPlans.some((plan) => plan.$id === selectedPlanId)) {
      setSelectedPlanId(yearPlans[0].$id)
    }
  }, [yearPlans, selectedPlanId])

  useEffect(() => {
    setOptimisticRegisteredStudentIds([])
  }, [selectedYear])

  const isRegisteredForYear = (studentId: string, year: number) =>
    year === selectedYear
      ? registeredStudentIdsForYear.has(studentId)
      : studentSchoolFees.some(
          (fee) =>
            fee.studentId === studentId &&
            getStudentFeeRegistrationYear(fee) === year
        )

  const filteredStudents = useMemo(() => {
    const term = search.trim().toLowerCase()
    return students.filter((student) => {
      const matchesSearch = term
        ? `${student.firstName} ${student.surname}`.toLowerCase().includes(term)
        : true
      const matchesClass = selectedClassId === "all" ? true : student.studentClass === selectedClassId
      const matchesAge = selectedAge === "all" ? true : String(student.age) === selectedAge
      return matchesSearch && matchesClass && matchesAge
    })
  }, [students, search, selectedClassId, selectedAge])

  const ageOptions = useMemo(() => {
    const uniqueAges = Array.from(new Set(students.map((student) => String(student.age).trim())))
      .filter((age) => age.length > 0)
      .sort((a, b) => Number(a) - Number(b))
    return uniqueAges
  }, [students])

  const classNameById = useMemo(
    () =>
      classes.reduce<Record<string, string>>((acc, item) => {
        acc[item.$id] = item.name
        return acc
      }, {}),
    [classes]
  )

  const unregisteredStudents = useMemo(
    () => filteredStudents.filter((student) => !registeredStudentIdsForYear.has(student.$id)),
    [filteredStudents, registeredStudentIdsForYear]
  )

  const registeredStudents = useMemo(
    () => filteredStudents.filter((student) => registeredStudentIdsForYear.has(student.$id)),
    [filteredStudents, registeredStudentIdsForYear]
  )

  const totalRegisteredStudents = useMemo(
    () => students.filter((student) => registeredStudentIdsForYear.has(student.$id)).length,
    [students, registeredStudentIdsForYear]
  )

  const selectedVisibleStudents = useMemo(
    () => filteredStudents.filter((student) => selectedStudentIds.includes(student.$id)),
    [filteredStudents, selectedStudentIds]
  )

  const selectedUnregisteredStudents = useMemo(
    () => selectedVisibleStudents.filter((student) => !registeredStudentIdsForYear.has(student.$id)),
    [selectedVisibleStudents, registeredStudentIdsForYear]
  )

  const getMonthsBetweenInclusive = (startDate: Date, endDate: Date) => {
    return (
      (endDate.getFullYear() - startDate.getFullYear()) * 12 +
      (endDate.getMonth() - startDate.getMonth()) +
      1
    )
  }

  useEffect(() => {
    setSelectedStudentIds((prev) =>
      prev.filter((id) => filteredStudents.some((student) => student.$id === id))
    )
  }, [filteredStudents])

  const registerStudentForSelectedPlan = async (student: IStudent) => {
    if (!selectedPlanId) {
      throw new Error("Please select a school fees plan before registering.")
    }

    if (isRegisteredForYear(student.$id, selectedYear)) {
      throw new Error(`${student.firstName} ${student.surname} is already registered for ${selectedYear}.`)
    }

    const selectedPlan = yearPlans.find((plan) => plan.$id === selectedPlanId)
    if (!selectedPlan) {
      throw new Error("The selected fee plan could not be found.")
    }

    const importedStartDate = student.enrollmentStartDate
      ? new Date(`${student.enrollmentStartDate}T00:00:00`)
      : null
    const startDate =
      importedStartDate &&
      !Number.isNaN(importedStartDate.getTime()) &&
      importedStartDate.getFullYear() === selectedYear
        ? importedStartDate
        : new Date(`${selectedYear}-01-01T12:00:00`)
    const endDate = new Date(`${selectedYear}-12-31T12:00:00`)

    const monthsToBill = getMonthsBetweenInclusive(startDate, endDate)
    const totalFees = selectedPlan.registrationFee + selectedPlan.monthlyFee * monthsToBill

    const createFeeResponse = await fetch("/api/student-fees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId: student.$id,
        schoolFeesRegId: selectedPlan.$id,
        registrationYear: selectedYear,
        startDate: `${selectedYear}-${String(startDate.getMonth() + 1).padStart(2, "0")}-${String(startDate.getDate()).padStart(2, "0")}`,
        registrationDate: student.registrationDate || "",
        endDate: `${selectedYear}-12-31`,
        fees: selectedPlan.monthlyFee,
        totalFees,
        paidAmount: 0,
        balance: totalFees,
        paymentFrequency: "monthly",
        paymentDate: 1,
      }),
    })

    const createFeeData = await createFeeResponse.json()
    if (!createFeeResponse.ok) {
      throw new Error(createFeeData?.message || "Failed to register student")
    }

    const newBalance = (student.balance || 0) + totalFees
    const updateStudentResponse = await fetch(`/api/students/${student.$id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ balance: newBalance }),
    })
    if (!updateStudentResponse.ok) {
      const registrationId = createFeeData?.data?._id
      if (registrationId) {
        await fetch(`/api/student-fees/${registrationId}`, { method: "DELETE" })
      }
      throw new Error("Student was registered but failed to update student balance.")
    }

    setOptimisticRegisteredStudentIds((prev) =>
      prev.includes(student.$id) ? prev : [...prev, student.$id]
    )
  }

  const registerStudent = async (student: IStudent) => {
    setIsSaving(true)
    try {
      await registerStudentForSelectedPlan(student)
      await onRefresh()
      toast({
        title: "Registered",
        description: `${student.firstName} ${student.surname} was registered for ${selectedYear}.`,
      })
      setSelectedStudentIds((prev) => prev.filter((id) => id !== student.$id))
    } catch (error) {
      toast({
        title: "Registration Failed",
        description: error instanceof Error ? error.message : "Could not register student.",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
      setDraggingStudentId(null)
    }
  }

  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    )
  }

  const selectAllVisible = () => {
    setSelectedStudentIds(filteredStudents.map((student) => student.$id))
  }

  const clearSelection = () => {
    setSelectedStudentIds([])
  }

  const registerSelectedStudents = async () => {
    if (!selectedPlanId) {
      toast({
        title: "Select Fee Plan",
        description: "Please select a school fees plan before registering.",
        variant: "destructive",
      })
      return
    }

    if (selectedUnregisteredStudents.length === 0) {
      toast({
        title: "No Students Selected",
        description: "Select at least one unregistered student to continue.",
        variant: "destructive",
      })
      return
    }

    setIsSaving(true)
    try {
      const results = await Promise.allSettled(
        selectedUnregisteredStudents.map((student) => registerStudentForSelectedPlan(student))
      )

      const successCount = results.filter((result) => result.status === "fulfilled").length
      const failed = results.filter((result) => result.status === "rejected") as PromiseRejectedResult[]

      await onRefresh()
      clearSelection()

      if (successCount > 0) {
        toast({
          title: "Bulk Registration Complete",
          description: `${successCount} student(s) were successfully registered for ${selectedYear}.`,
        })
      }

      if (failed.length > 0) {
        const firstReason = failed[0].reason instanceof Error ? failed[0].reason.message : "Unknown error"
        toast({
          title: "Some Registrations Failed",
          description: `${failed.length} student(s) failed. First error: ${firstReason}`,
          variant: "destructive",
        })
      }
    } finally {
      setIsSaving(false)
    }
  }

  const assignSelectedStudentsToClass = async () => {
    if (!assignmentClassId) {
      toast({
        title: "Select Class",
        description: "Choose the class to assign to the selected students.",
        variant: "destructive",
      })
      return
    }

    if (selectedVisibleStudents.length === 0) {
      toast({
        title: "No Students Selected",
        description: "Select at least one visible student to continue.",
        variant: "destructive",
      })
      return
    }

    setIsSaving(true)
    try {
      const response = await fetch("/api/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentIds: selectedVisibleStudents.map((student) => student.$id),
          studentClass: assignmentClassId,
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data?.message || "Could not assign students to the selected class.")
      }

      await onRefresh()
      setSelectedStudentIds([])
      setSelectedClassId("all")
      toast({
        title: "Class Assigned",
        description: `${selectedVisibleStudents.length} student(s) were assigned successfully.`,
      })
    } catch (error) {
      toast({
        title: "Class Assignment Failed",
        description: error instanceof Error ? error.message : "Could not assign students.",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const clearFilters = () => {
    setSelectedClassId("all")
    setSelectedAge("all")
    setSearch("")
  }

  const deleteStudentRegistrations = async (student: IStudent) => {
    const registrationsToDelete = studentSchoolFees.filter(
      (fee) =>
        fee.studentId === student.$id &&
        getStudentFeeRegistrationYear(fee) === selectedYear
    )

    if (registrationsToDelete.length === 0) return

    const confirmed = window.confirm(
      `Delete ${registrationsToDelete.length} registration record(s) for ${student.firstName} ${student.surname} in ${selectedYear}? Payment transactions will remain available.`
    )
    if (!confirmed) return

    setIsSaving(true)
    try {
      for (const registration of registrationsToDelete) {
        const response = await fetch(`/api/student-fees/${registration.$id}`, {
          method: "DELETE",
        })
        const result = await response.json()
        if (!response.ok) {
          throw new Error(result?.message || "Could not delete registration.")
        }
      }

      setOptimisticRegisteredStudentIds((current) =>
        current.filter((studentId) => studentId !== student.$id)
      )
      await onRefresh()
      toast({
        title: "Registration Deleted",
        description: `${student.firstName} ${student.surname} is now unregistered for ${selectedYear}.`,
      })
    } catch (error) {
      toast({
        title: "Delete Failed",
        description: error instanceof Error ? error.message : "Could not delete registration.",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const yearRange = Array.from({ length: 11 }, (_, i) => new Date().getFullYear() - 5 + i)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        <Select1 value={selectedYear.toString()} onValueChange={(v) => setSelectedYear(parseInt(v, 10))}>
          <SelectTrigger>
            <SelectValue1 placeholder="Select year" />
          </SelectTrigger>
          <SelectContent>
            {yearRange.map((year) => (
              <SelectItem key={year} value={year.toString()}>
                {year}
              </SelectItem>
            ))}
          </SelectContent>
        </Select1>

        <Select1 value={selectedPlanId} onValueChange={setSelectedPlanId}>
          <SelectTrigger>
            <SelectValue1 placeholder="Select fee plan" />
          </SelectTrigger>
          <SelectContent>
            {yearPlans.map((plan) => (
              <SelectItem key={plan.$id} value={plan.$id}>
                {plan.ageStart}-{plan.ageEnd} {plan.ageUnit} | R{plan.monthlyFee}/month
              </SelectItem>
            ))}
          </SelectContent>
        </Select1>

        <Select1 value={selectedClassId} onValueChange={setSelectedClassId}>
          <SelectTrigger>
            <SelectValue1 placeholder="Filter by class" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
            {classes.map((classItem) => (
              <SelectItem key={classItem.$id} value={classItem.$id}>
                {classItem.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select1>

        <Select1 value={selectedAge} onValueChange={setSelectedAge}>
          <SelectTrigger>
            <SelectValue1 placeholder="Filter by age" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Ages</SelectItem>
            {ageOptions.map((age) => (
              <SelectItem key={age} value={age}>
                {age}
              </SelectItem>
            ))}
          </SelectContent>
        </Select1>

        <Input
          placeholder="Search student..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={selectAllVisible}
          disabled={isSaving || filteredStudents.length === 0}
        >
          Select All Visible ({filteredStudents.length})
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={clearSelection}
          disabled={isSaving || selectedStudentIds.length === 0}
        >
          Clear Selection
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={clearFilters}
          disabled={isSaving || (selectedClassId === "all" && selectedAge === "all" && !search)}
        >
          Clear Filters
        </Button>
        <Badge variant="outline">{selectedStudentIds.length} selected</Badge>
      </div>

      <div className="flex flex-col gap-2 rounded-md border bg-slate-50 p-3 sm:flex-row sm:items-center">
        <Select1 value={assignmentClassId} onValueChange={setAssignmentClassId}>
          <SelectTrigger className="bg-white sm:w-[240px]">
            <SelectValue1 placeholder="Choose class to assign" />
          </SelectTrigger>
          <SelectContent>
            {classes.map((classItem) => (
              <SelectItem key={classItem.$id} value={classItem.$id}>
                {classItem.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select1>
        <Button
          type="button"
          variant="secondary"
          onClick={assignSelectedStudentsToClass}
          disabled={isSaving || !assignmentClassId || selectedVisibleStudents.length === 0}
        >
          Assign Selected to Class ({selectedVisibleStudents.length})
        </Button>
        <Button
          type="button"
          onClick={registerSelectedStudents}
          disabled={isSaving || !selectedPlanId || selectedUnregisteredStudents.length === 0}
        >
          {isSaving ? "Working..." : `Register Selected (${selectedUnregisteredStudents.length})`}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border rounded-md p-3">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold">Unregistered</h3>
            <Badge variant="outline">{unregisteredStudents.length}</Badge>
          </div>
          <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
            {unregisteredStudents.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No unregistered students match the current filters.
              </p>
            )}
            {unregisteredStudents.map((student) => (
              <div
                key={student.$id}
                draggable={!isSaving}
                onDragStart={(e) => {
                  e.dataTransfer.setData("studentId", student.$id)
                  setDraggingStudentId(student.$id)
                }}
                className="rounded-md border p-2 bg-white cursor-grab active:cursor-grabbing"
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      className="h-4 w-4"
                      checked={selectedStudentIds.includes(student.$id)}
                      onChange={() => toggleStudentSelection(student.$id)}
                      disabled={isSaving}
                    />
                    <span className="text-sm font-medium truncate">
                      {student.firstName} {student.surname}
                    </span>
                  </label>
                  <div className="text-sm font-medium flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {classNameById[student.studentClass] || "No Class"}
                    </span>
                    {selectedStudentIds.includes(student.$id) && (
                      <Badge variant="secondary">Selected</Badge>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isSaving || !selectedPlanId}
                    onClick={() => registerStudent(student)}
                  >
                    Register
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div
          className={`border rounded-md p-3 min-h-[220px] ${draggingStudentId ? "bg-green-50 border-green-300" : ""}`}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const studentId = e.dataTransfer.getData("studentId")
            const student = students.find((item) => item.$id === studentId)
            if (student) registerStudent(student)
          }}
        >
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold">Registered</h3>
            <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
              {registeredStudents.length === totalRegisteredStudents
                ? totalRegisteredStudents
                : `${registeredStudents.length} shown / ${totalRegisteredStudents} total`}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mb-2">
            Successful registrations appear here immediately. Scroll to view the full list.
          </p>
          <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
            {registeredStudents.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No registered students match the current filters.
              </p>
            )}
            {registeredStudents.map((student) => (
              <div key={student.$id} className="rounded-md border p-2 bg-green-50">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex min-w-0 cursor-pointer items-center gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <input
                      type="checkbox"
                      className="h-4 w-4"
                      checked={selectedStudentIds.includes(student.$id)}
                      onChange={() => toggleStudentSelection(student.$id)}
                      disabled={isSaving}
                    />
                    <span className="truncate text-sm font-medium">
                      {student.firstName} {student.surname}
                    </span>
                  </span>
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {classNameById[student.studentClass] || "Unassigned"}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-red-600 hover:text-red-700"
                      disabled={isSaving}
                      onClick={() => deleteStudentRegistrations(student)}
                    >
                      Delete Registration
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
