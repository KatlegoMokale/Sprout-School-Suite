"use client"

import { useState, useEffect } from "react"
import { useDispatch, useSelector } from 'react-redux' // Import Redux hooks
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select1,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue1,
} from "@/components/ui/select"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { MoreHorizontal, PlusCircle, Search, UserPlus, UserRoundIcon as UserRoundPen } from 'lucide-react'
import CsvStudentImport from "@/components/ui/csv-student-import"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import StudentRegistration from "@/components/ui/StudentRegistration"
import StudentRegistrationManager from "@/components/ui/StudentRegistrationManager"
import { IClass, IStudent } from "@/lib/utils"
import { RootState, AppDispatch } from '@/lib/store' // Import RootState and AppDispatch
import { fetchStudents, selectStudents } from '@/lib/features/students/studentsSlice' // Import Redux actions and selectors
import { fetchClasses, selectClasses } from '@/lib/features/classes/classesSlice' // Import Redux actions and selectors
import { toast } from "@/hooks/use-toast"

export default function StudentManagement() {
  const dispatch = useDispatch<AppDispatch>() // Use AppDispatch type for dispatch
  const { students, studentStatus, studentError } = useSelector((state: RootState) => state.students);
  const { classes, classesStatus, classesError } = useSelector((state: RootState)=> state.classes) // Get classes from Redux store
  const [isLoading, setIsLoading] = useState(true)
  const [error1, setError] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedClass, setSelectedClass] = useState<string>("all")
  const [sortConfig, setSortConfig] = useState<{ key: keyof IStudent; direction: 'asc' | 'desc' } | null>(null)
  const [manageRegistrationOpen, setManageRegistrationOpen] = useState(false)
  const [selectedStudentForRegistration, setSelectedStudentForRegistration] = useState<IStudent | null>(null)
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([])
  const [assignmentClassId, setAssignmentClassId] = useState("")
  const [isAssigningClass, setIsAssigningClass] = useState(false)

  const recordsPerPage = 10

  useEffect(() => {
    // Fetch students and classes if they haven't been fetched yet
    if (studentStatus === 'idle') {
      dispatch(fetchStudents())

    }
    if (classesStatus === 'idle') {
      dispatch(fetchClasses())
    }
    // Set loading state based on the status of both students and classes
    setIsLoading(studentStatus === 'loading' || classesStatus === 'loading')
    // Set error if either fetch fails
    if (studentStatus === 'failed' || classesStatus === 'failed') {
      setError("Failed to fetch data. Please try reloading the page.")
    }
  }, [dispatch, studentStatus, classesStatus])

  const handleDeleteStudent = async (studentId: string) => {
    try {
      const response = await fetch(`/api/students/${studentId}`, {
        method: "DELETE",
      })
      if (!response.ok) {
        throw new Error("Failed to delete student")
      }
      // After successful deletion, re-fetch students
      dispatch(fetchStudents())
    } catch (error) {
      console.error("Error deleting student:", error)
    }
  }

  const filteredStudents = students.filter((student) => {
    const searchMatch = `${student.firstName} ${student.secondName} ${student.surname}`
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
    const classMatch = selectedClass === "all" || student.studentClass === selectedClass
    return searchMatch && classMatch
  })

  const sortedStudents = [...filteredStudents].sort((a, b) => {
    if (!sortConfig) return 0
    const { key, direction } = sortConfig
    const aValue = a[key] ?? ""
    const bValue = b[key] ?? ""
    if (aValue < bValue) return direction === 'asc' ? -1 : 1
    if (aValue > bValue) return direction === 'asc' ? 1 : -1
    return 0
  })

  const indexOfLastRecord = currentPage * recordsPerPage
  const indexOfFirstRecord = indexOfLastRecord - recordsPerPage
  const currentRecords = sortedStudents.slice(indexOfFirstRecord, indexOfLastRecord)

  const totalPages = Math.ceil(sortedStudents.length / recordsPerPage)
  const currentPageStudentIds = currentRecords.map((student) => student.$id)
  const allCurrentPageStudentsSelected =
    currentPageStudentIds.length > 0 &&
    currentPageStudentIds.every((studentId) => selectedStudentIds.includes(studentId))

  const handleSort = (key: keyof IStudent) => {
    setSortConfig((prevConfig) => {
      if (prevConfig?.key === key) {
        return { key, direction: prevConfig.direction === 'asc' ? 'desc' : 'asc' }
      }
      return { key, direction: 'asc' }
    })
  }

  const getClassName = (studentClass: string) => {
    if (!studentClass || studentClass === "Imported") return "Unassigned"
    return classes.find((c) => c.$id === studentClass)?.name || "Unassigned"
  }

  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudentIds((current) =>
      current.includes(studentId)
        ? current.filter((id) => id !== studentId)
        : [...current, studentId]
    )
  }

  const toggleCurrentPageSelection = () => {
    setSelectedStudentIds((current) =>
      allCurrentPageStudentsSelected
        ? current.filter((id) => !currentPageStudentIds.includes(id))
        : Array.from(new Set([...current, ...currentPageStudentIds]))
    )
  }

  const assignSelectedStudentsToClass = async () => {
    if (!assignmentClassId || selectedStudentIds.length === 0) return

    setIsAssigningClass(true)
    try {
      const response = await fetch("/api/students", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentIds: selectedStudentIds, studentClass: assignmentClassId }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data?.message || "Could not assign the selected students.")
      }

      await dispatch(fetchStudents())
      setSelectedStudentIds([])
      setSelectedClass("all")
      toast({
        title: "Class Assigned",
        description: `${data.matchedCount} student(s) are now assigned to the selected class.`,
      })
    } catch (error) {
      toast({
        title: "Class Assignment Failed",
        description: error instanceof Error ? error.message : "Could not assign students.",
        variant: "destructive",
      })
    } finally {
      setIsAssigningClass(false)
    }
  }

  return (
    <div className="  px-4 py-8">
      <Dialog open={manageRegistrationOpen} onOpenChange={setManageRegistrationOpen}>
        <StudentRegistrationManager
          student={selectedStudentForRegistration}
          onSaved={async () => {
            await dispatch(fetchStudents())
          }}
        />
      </Dialog>
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <CardTitle className="text-2xl font-bold">Student Management</CardTitle>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search students..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8"
                />
              </div>
              <Select1 value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue1 placeholder="Filter by class" />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  <SelectItem value="all">All Classes</SelectItem>
                  {classes.map((classItem) => (
                    <SelectItem className=" hover:bg-green-200" key={classItem.$id} value={classItem.$id}>
                      {classItem.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select1>
              <CsvStudentImport onImportComplete={() => dispatch(fetchStudents())} />
              <Link href="/students/add-student">
                <Button size="sm">
                  <UserPlus className="h-4 w-4 mr-2" />
                  Add New Student
                </Button>
              </Link>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button size="sm">
                      <UserRoundPen className="h-4 w-4 mr-2" />
                        Register Student
                    </Button>
                  </DialogTrigger>
                  <DialogContent className=" container">
                    <DialogTitle hidden>
                      Register Student
                    </DialogTitle>
                    <StudentRegistration/>
                  </DialogContent>
                  
                </Dialog>
                

            </div>
          </div>
          <div className="mt-4 flex flex-col gap-2 rounded-md border bg-slate-50 p-3 sm:flex-row sm:items-center">
            <span className="text-sm font-medium">{selectedStudentIds.length} student(s) selected</span>
            <Select1 value={assignmentClassId} onValueChange={setAssignmentClassId}>
              <SelectTrigger className="bg-white sm:w-[220px]">
                <SelectValue1 placeholder="Assign to class" />
              </SelectTrigger>
              <SelectContent className="bg-white">
                {classes.map((classItem) => (
                  <SelectItem key={classItem.$id} value={classItem.$id}>
                    {classItem.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select1>
            <Button
              size="sm"
              onClick={assignSelectedStudentsToClass}
              disabled={isAssigningClass || !assignmentClassId || selectedStudentIds.length === 0}
            >
              {isAssigningClass ? "Assigning..." : "Assign Selected"}
            </Button>
            {selectedStudentIds.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setSelectedStudentIds([])}>
                Clear Selection
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <input
                      type="checkbox"
                      className="h-4 w-4"
                      aria-label="Select students on this page"
                      checked={allCurrentPageStudentsSelected}
                      onChange={toggleCurrentPageSelection}
                    />
                  </TableHead>
                  <TableHead onClick={() => handleSort('firstName')} className="cursor-pointer">
                    Name {sortConfig?.key === 'firstName' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </TableHead>
                  <TableHead onClick={() => handleSort('surname')} className="cursor-pointer">
                    Surname {sortConfig?.key === 'surname' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </TableHead>
                  <TableHead onClick={() => handleSort('dateOfBirth')} className="cursor-pointer">
                    Date of Birth {sortConfig?.key === 'dateOfBirth' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </TableHead>
                  <TableHead>Age</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Parent</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <AnimatePresence>
                  {currentRecords.map((student) => (
                    <motion.tr
                      key={student.$id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <TableCell>
                        <input
                          type="checkbox"
                          className="h-4 w-4"
                          aria-label={`Select ${student.firstName} ${student.surname}`}
                          checked={selectedStudentIds.includes(student.$id)}
                          onChange={() => toggleStudentSelection(student.$id)}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar>
                            <AvatarImage src={`https://api.dicebear.com/6.x/initials/svg?seed=${student.firstName} ${student.surname}`} />
                            <AvatarFallback>{student.firstName[0]}{student.surname[0]}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">{student.firstName} {student.secondName}</p>
                            <p className="text-sm text-muted-foreground">ID: {student.$id}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{student.surname}</TableCell>
                      <TableCell>{student.dateOfBirth}</TableCell>
                      <TableCell>{student.age}</TableCell>
                      <TableCell>{getClassName(student.studentClass)}</TableCell>
                      <TableCell>
                        {[student.guardian1?.firstName || student.p1_firstName, student.guardian1?.surname || student.p1_surname]
                          .filter(Boolean)
                          .join(" ") || "Not provided"}
                      </TableCell>
                      <TableCell>
                        {student.guardian1?.phoneNumber || student.p1_phoneNumber || "Not provided"}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Actions</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link href={`/students/edit-student/${student.$id}`}>Edit</Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDeleteStudent(student.$id)}>
                              Delete
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setSelectedStudentForRegistration(student)
                                setManageRegistrationOpen(true)
                              }}
                            >
                              Manage Registration
                            </DropdownMenuItem>
                            <DropdownMenuItem>Add Payment</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </TableBody>
            </Table>
          </div>
        </CardContent>
        <CardFooter className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {indexOfFirstRecord + 1} to {Math.min(indexOfLastRecord, sortedStudents.length)} of {sortedStudents.length} students
          </p>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
            >
              Next
            </Button>
          </div>
        </CardFooter>
      </Card>
    </div>
  )
}
