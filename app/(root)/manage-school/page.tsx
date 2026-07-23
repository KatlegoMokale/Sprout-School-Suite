"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Edit,
  GraduationCap,
  Mail,
  Phone,
  PlusCircle,
  Search,
  ShieldAlert,
  Trash2,
  UserRoundCheck,
  Users,
} from "lucide-react"
import { useDispatch, useSelector } from "react-redux"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Select1, SelectContent, SelectItem, SelectTrigger, SelectValue1 } from "@/components/ui/select"
import Classes from "@/components/ui/ClassForm"
import Event from "@/components/ui/event"
import StaffTable from "@/components/ui/StaffTable"
import CsvStaffImport from "@/components/ui/csv-staff-import"
import { toast } from "@/hooks/use-toast"
import { type AppDispatch, type RootState } from "@/lib/store"
import { fetchClasses } from "@/lib/features/classes/classesSlice"
import { fetchEvents } from "@/lib/features/events/eventsSlice"
import { fetchStudents } from "@/lib/features/students/studentsSlice"
import { fetchStuff } from "@/lib/features/stuff/stuffSlice"
import { type IClass, type IEvent, type IStuff } from "@/lib/utils"

type DeleteTarget = { id: string; type: "class" | "event" | "staff"; name: string }

export default function SchoolTeamManagement() {
  const dispatch = useDispatch<AppDispatch>()
  const { classes, classesStatus } = useSelector((state: RootState) => state.classes)
  const { stuff: staff, stuffStatus } = useSelector((state: RootState) => state.stuff)
  const { events, eventsStatus } = useSelector((state: RootState) => state.events)
  const { students, studentStatus } = useSelector((state: RootState) => state.students)
  const [searchTerm, setSearchTerm] = useState("")
  const [classCreateOpen, setClassCreateOpen] = useState(false)
  const [assignmentClass, setAssignmentClass] = useState<IClass | null>(null)
  const [selectedTeacherId, setSelectedTeacherId] = useState("")
  const [isAssigningTeacher, setIsAssigningTeacher] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    if (classesStatus === "idle") dispatch(fetchClasses())
    if (stuffStatus === "idle") dispatch(fetchStuff())
    if (eventsStatus === "idle") dispatch(fetchEvents())
    if (studentStatus === "idle") dispatch(fetchStudents())
  }, [classesStatus, dispatch, eventsStatus, studentStatus, stuffStatus])

  const isLoading = [classesStatus, stuffStatus, eventsStatus, studentStatus].some(
    (status) => status === "idle" || status === "loading"
  )
  const hasError = [classesStatus, stuffStatus, eventsStatus, studentStatus].some(
    (status) => status === "failed"
  )

  const assignedTeacherIds = new Set(classes.map((classroom) => classroom.teacherId))
  const teachingTeam = staff.filter((member) => {
    const position = member.position.toLowerCase()
    return (
      assignedTeacherIds.has(member.$id) ||
      position.includes("teacher") ||
      position.includes("assistant") ||
      position.includes("educator") ||
      position.includes("practitioner")
    )
  })
  const studentsByClass = useMemo(() => {
    const counts = new Map<string, number>()
    students.forEach((student) => {
      if (!student.studentClass) return
      counts.set(student.studentClass, (counts.get(student.studentClass) || 0) + 1)
    })
    return counts
  }, [students])
  const classesByTeacher = useMemo(() => {
    const assignments = new Map<string, IClass[]>()
    classes.forEach((classroom) => {
      assignments.set(classroom.teacherId, [...(assignments.get(classroom.teacherId) || []), classroom])
    })
    return assignments
  }, [classes])
  const classIds = new Set(classes.map((classroom) => classroom.$id))
  const unassignedStudents = students.filter(
    (student) => !student.studentClass || !classIds.has(student.studentClass)
  )
  const classesNeedingTeacher = classes.filter(
    (classroom) => !staff.some((member) => member.$id === classroom.teacherId)
  )

  const normalizedSearch = searchTerm.trim().toLowerCase()
  const filteredStaff = staff
    .filter((member) =>
      `${member.firstName} ${member.secondName || ""} ${member.surname} ${member.position}`
        .toLowerCase()
        .includes(normalizedSearch)
    )
    .sort((left, right) =>
      `${left.firstName} ${left.surname}`.localeCompare(`${right.firstName} ${right.surname}`)
    )
  const filteredTeachingTeam = teachingTeam.filter((member) =>
    `${member.firstName} ${member.surname} ${member.position}`.toLowerCase().includes(normalizedSearch)
  )

  const openTeacherAssignment = (classroom: IClass) => {
    setAssignmentClass(classroom)
    setSelectedTeacherId(classroom.teacherId)
  }

  const assignTeacher = async () => {
    if (!assignmentClass || !selectedTeacherId) return
    const teacher = staff.find((member) => member.$id === selectedTeacherId)
    if (!teacher) return

    setIsAssigningTeacher(true)
    try {
      const response = await fetch(`/api/class/${assignmentClass.$id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: assignmentClass.name,
          ageStart: assignmentClass.ageStart,
          ageEnd: assignmentClass.ageEnd,
          ageUnit: assignmentClass.ageUnit,
          teacherId: teacher.$id,
          teacherName: `${teacher.firstName} ${teacher.surname}`,
        }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || "Teacher could not be changed.")
      await dispatch(fetchClasses())
      toast({
        title: "Teacher Changed",
        description: `${teacher.firstName} ${teacher.surname} is now assigned to ${assignmentClass.name}.`,
      })
      setAssignmentClass(null)
    } catch (assignmentError) {
      toast({
        title: "Unable to Change Teacher",
        description: assignmentError instanceof Error ? assignmentError.message : "Teacher could not be changed.",
        variant: "destructive",
      })
    } finally {
      setIsAssigningTeacher(false)
    }
  }

  const deleteItem = async () => {
    if (!deleteTarget) return
    setIsDeleting(true)
    try {
      const apiPath =
        deleteTarget.type === "staff"
          ? "staff"
          : deleteTarget.type === "event"
          ? "events"
          : "class"
      const response = await fetch(`/api/${apiPath}/${deleteTarget.id}`, { method: "DELETE" })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || `${deleteTarget.name} could not be deleted.`)

      if (deleteTarget.type === "class") await dispatch(fetchClasses())
      if (deleteTarget.type === "event") await dispatch(fetchEvents())
      if (deleteTarget.type === "staff") await Promise.all([dispatch(fetchStuff()), dispatch(fetchClasses())])
      toast({ title: "Deleted", description: `${deleteTarget.name} was deleted successfully.` })
      setDeleteTarget(null)
    } catch (deleteError) {
      toast({
        title: "Cannot Delete",
        description: deleteError instanceof Error ? deleteError.message : "This item could not be deleted.",
        variant: "destructive",
      })
    } finally {
      setIsDeleting(false)
    }
  }

  if (hasError) {
    return (
      <Card className="border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30">
        <CardContent className="p-6 text-red-700 dark:text-red-200">
          Classes and staff could not be loaded. Please refresh and try again.
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-8 px-1 pb-8">
      <section className="relative overflow-hidden rounded-[32px] border border-emerald-900/70 bg-[linear-gradient(135deg,#0f766e,#14532d_55%,#713f12)] px-6 py-7 text-white shadow-[0_30px_80px_rgba(15,118,110,0.2)] sm:px-8">
        <div className="absolute right-0 top-0 h-52 w-52 rounded-full bg-emerald-200/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.28em] text-emerald-100/75">
              Classes and teaching team
            </p>
            <h1 className="mb-3 pt-0 text-4xl text-white sm:text-5xl">Put the right teacher with every class.</h1>
            <p className="max-w-xl text-sm text-emerald-50/80 sm:text-base">
              See student numbers, teacher workload, unassigned learners, and change class teachers without using IDs or technical forms.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:min-w-[520px]">
            <HeroMetric label="Classes" value={classes.length} loading={isLoading} />
            <HeroMetric label="Teaching team" value={teachingTeam.length} loading={isLoading} />
            <HeroMetric label="Students placed" value={students.length - unassignedStudents.length} loading={isLoading} />
            <HeroMetric label="Need placement" value={unassignedStudents.length} loading={isLoading} />
          </div>
        </div>
      </section>

      {(classesNeedingTeacher.length > 0 || unassignedStudents.length > 0) && !isLoading && (
        <div className="grid gap-3 md:grid-cols-2">
          {classesNeedingTeacher.length > 0 && (
            <Link href="#classes" className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50/80 p-4 text-red-800 dark:border-red-900/60 dark:bg-red-950/25 dark:text-red-200">
              <ShieldAlert className="h-5 w-5" />
              <span><strong>{classesNeedingTeacher.length}</strong> class{classesNeedingTeacher.length === 1 ? "" : "es"} need a valid teacher assignment.</span>
              <ArrowRight className="ml-auto h-4 w-4" />
            </Link>
          )}
          {unassignedStudents.length > 0 && (
            <Link href="/students/registration" className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-200">
              <GraduationCap className="h-5 w-5" />
              <span><strong>{unassignedStudents.length}</strong> student{unassignedStudents.length === 1 ? "" : "s"} still need a class.</span>
              <ArrowRight className="ml-auto h-4 w-4" />
            </Link>
          )}
        </div>
      )}

      <Tabs defaultValue="classes" className="space-y-6">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-2xl p-1 sm:grid-cols-4">
          <TabsTrigger value="classes" className="rounded-xl py-2.5">Classes</TabsTrigger>
          <TabsTrigger value="teachers" className="rounded-xl py-2.5">Teachers</TabsTrigger>
          <TabsTrigger value="staff" className="rounded-xl py-2.5">All Staff</TabsTrigger>
          <TabsTrigger value="events" className="rounded-xl py-2.5">Events</TabsTrigger>
        </TabsList>

        <TabsContent value="classes" id="classes" className="space-y-5">
          <SectionHeader
            eyebrow="Classroom overview"
            title="Classes and teacher assignments"
            description="Student counts and teacher changes are available directly from each card."
            actions={
              <Dialog open={classCreateOpen} onOpenChange={setClassCreateOpen}>
                <DialogTrigger asChild>
                  <Button><PlusCircle className="mr-2 h-4 w-4" />Add Class</Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader><DialogTitle>Add a New Class</DialogTitle><DialogDescription>Create the class and choose its teacher.</DialogDescription></DialogHeader>
                  <Classes onComplete={() => setClassCreateOpen(false)} />
                </DialogContent>
              </Dialog>
            }
          />
          {isLoading ? (
            <CardGridSkeleton />
          ) : classes.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {classes.map((classroom, index) => {
                const teacher = staff.find((member) => member.$id === classroom.teacherId)
                const studentCount = studentsByClass.get(classroom.$id) || 0
                return (
                  <motion.div key={classroom.$id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }}>
                    <Card className="h-full overflow-hidden">
                      <div className={`h-2 ${teacher ? "bg-gradient-to-r from-emerald-500 to-cyan-400" : "bg-gradient-to-r from-red-500 to-orange-400"}`} />
                      <CardContent className="p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500 dark:text-slate-400">
                              {formatAgeRange(classroom)}
                            </p>
                            <h2 className="mt-2 text-2xl font-semibold">{classroom.name}</h2>
                          </div>
                          <div className="rounded-2xl bg-emerald-50 px-3 py-2 text-center dark:bg-emerald-950/35">
                            <p className="text-2xl font-bold text-emerald-800 dark:text-emerald-200">{studentCount}</p>
                            <p className="text-[10px] uppercase tracking-wide text-emerald-700/70 dark:text-emerald-300/70">Students</p>
                          </div>
                        </div>

                        <div className={`mt-5 flex items-center gap-3 rounded-2xl border p-4 ${teacher ? "border-stone-200/80 bg-stone-50/70 dark:border-slate-700 dark:bg-slate-800/45" : "border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/25"}`}>
                          <Avatar className="h-11 w-11 border border-emerald-200 dark:border-emerald-900">
                            <AvatarImage src="/assets/placeholderprofile.svg" alt="" />
                            <AvatarFallback>{teacher ? `${teacher.firstName[0]}${teacher.surname[0]}` : "?"}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-xs text-stone-500 dark:text-slate-400">Class teacher</p>
                            <p className="truncate font-semibold">{teacher ? `${teacher.firstName} ${teacher.surname}` : "Teacher needs reassignment"}</p>
                            {teacher && <p className="truncate text-xs text-stone-500 dark:text-slate-400">{teacher.position}</p>}
                          </div>
                        </div>

                        <div className="mt-5 grid grid-cols-2 gap-2">
                          <Button variant="outline" onClick={() => openTeacherAssignment(classroom)}>
                            <UserRoundCheck className="mr-2 h-4 w-4" />
                            Change Teacher
                          </Button>
                          <Button variant="outline" asChild>
                            <Link href={`/manage-school/class/${classroom.$id}`}><Edit className="mr-2 h-4 w-4" />Edit Class</Link>
                          </Button>
                        </div>
                        <Button
                          variant="ghost"
                          className="mt-2 w-full text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-300 dark:hover:bg-red-950/30"
                          onClick={() => setDeleteTarget({ id: classroom.$id, type: "class", name: classroom.name })}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />Delete Class
                        </Button>
                      </CardContent>
                    </Card>
                  </motion.div>
                )
              })}
            </div>
          ) : (
            <EmptyState icon={BookOpen} title="No classes yet" description="Create your first class and assign a teacher." />
          )}
        </TabsContent>

        <TabsContent value="teachers" className="space-y-5">
          <SectionHeader
            eyebrow="Teaching team"
            title="Teacher workload"
            description="See which classes each teacher manages and quickly open their staff profile."
            actions={<SearchField value={searchTerm} onChange={setSearchTerm} placeholder="Search teachers…" />}
          />
          {isLoading ? <CardGridSkeleton /> : filteredTeachingTeam.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredTeachingTeam.map((teacher) => {
                const assignedClasses = classesByTeacher.get(teacher.$id) || []
                const assignedStudentCount = assignedClasses.reduce(
                  (sum, classroom) => sum + (studentsByClass.get(classroom.$id) || 0),
                  0
                )
                return (
                  <Card key={teacher.$id} className="overflow-hidden">
                    <CardContent className="p-5">
                      <div className="flex items-start gap-4">
                        <Avatar className="h-14 w-14 border border-emerald-200 dark:border-emerald-900">
                          <AvatarImage src="/assets/placeholderprofile.svg" alt="" />
                          <AvatarFallback className="text-lg">{teacher.firstName[0]}{teacher.surname[0]}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <h2 className="truncate text-xl font-semibold">{teacher.firstName} {teacher.surname}</h2>
                          <p className="text-sm text-emerald-700 dark:text-emerald-300">{teacher.position}</p>
                        </div>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${assignedClasses.length > 0 ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200" : "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-200"}`}>
                          {assignedClasses.length > 0 ? `${assignedClasses.length} class${assignedClasses.length === 1 ? "" : "es"}` : "Unassigned"}
                        </span>
                      </div>
                      <div className="mt-5 grid grid-cols-2 gap-3">
                        <div className="rounded-2xl bg-stone-50 p-3 dark:bg-slate-800/50"><p className="text-xs text-stone-500 dark:text-slate-400">Classes</p><p className="mt-1 text-2xl font-bold">{assignedClasses.length}</p></div>
                        <div className="rounded-2xl bg-stone-50 p-3 dark:bg-slate-800/50"><p className="text-xs text-stone-500 dark:text-slate-400">Students</p><p className="mt-1 text-2xl font-bold">{assignedStudentCount}</p></div>
                      </div>
                      <div className="mt-4 flex min-h-9 flex-wrap gap-2">
                        {assignedClasses.length > 0 ? assignedClasses.map((classroom) => (
                          <button key={classroom.$id} type="button" onClick={() => openTeacherAssignment(classroom)} className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/35 dark:text-emerald-200">
                            {classroom.name}
                          </button>
                        )) : <p className="text-xs text-stone-500 dark:text-slate-400">Available for a class assignment.</p>}
                      </div>
                      <div className="mt-5 flex gap-2">
                        <Button variant="outline" className="flex-1" asChild><Link href={`/manage-school/stuff/${teacher.$id}`}><Edit className="mr-2 h-4 w-4" />Edit Profile</Link></Button>
                        {teacher.contact && <Button variant="ghost" size="icon" asChild><a href={`tel:${teacher.contact}`} aria-label={`Call ${teacher.firstName}`}><Phone className="h-4 w-4" /></a></Button>}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          ) : <EmptyState icon={Users} title="No teachers found" description="Add a teacher or adjust your search." />}
        </TabsContent>

        <TabsContent value="staff" className="space-y-5">
          <SectionHeader
            eyebrow="Staff directory"
            title="All staff members"
            description="Manage teachers, assistants, administrators, and support staff."
            actions={
              <div className="flex flex-wrap gap-2">
                <SearchField value={searchTerm} onChange={setSearchTerm} placeholder="Search staff…" />
                <CsvStaffImport onImportComplete={() => dispatch(fetchStuff())} />
                <Button asChild><Link href="/manage-school/add-stuff"><PlusCircle className="mr-2 h-4 w-4" />Add Staff</Link></Button>
              </div>
            }
          />
          {isLoading ? <Skeleton className="h-[420px] rounded-[28px]" /> : (
            <Card className="overflow-hidden"><CardContent className="p-0"><StaffTable staff={filteredStaff} onDelete={(id) => {
              const member = staff.find((item) => item.$id === id)
              setDeleteTarget({ id, type: "staff", name: member ? `${member.firstName} ${member.surname}` : "Staff member" })
            }} /></CardContent></Card>
          )}
        </TabsContent>

        <TabsContent value="events" className="space-y-5">
          <SectionHeader
            eyebrow="School calendar"
            title="Events"
            description="Keep upcoming school activities visible to the admin team."
            actions={
              <Dialog>
                <DialogTrigger asChild><Button><PlusCircle className="mr-2 h-4 w-4" />Create Event</Button></DialogTrigger>
                <DialogContent><DialogHeader><DialogTitle>Create Event</DialogTitle><DialogDescription>Add an activity to the school calendar.</DialogDescription></DialogHeader><Event /></DialogContent>
              </Dialog>
            }
          />
          {isLoading ? <CardGridSkeleton /> : events.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {events.map((event: IEvent) => (
                <Card key={event.$id} className="overflow-hidden">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-4">
                      <span className="rounded-2xl bg-blue-100 p-3 text-blue-700 dark:bg-blue-950/50 dark:text-blue-200"><CalendarDays className="h-5 w-5" /></span>
                      <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium dark:bg-slate-800">{new Date(event.date).toLocaleDateString("en-ZA", { day: "2-digit", month: "short", year: "numeric" })}</span>
                    </div>
                    <h2 className="mt-4 text-xl font-semibold">{event.eventName}</h2>
                    <p className="mt-2 line-clamp-2 text-sm text-stone-500 dark:text-slate-400">{event.description}</p>
                    <div className="mt-5 flex gap-2">
                      <Button variant="outline" className="flex-1" asChild><Link href={`/manage-school/event/${event.$id}`}><Edit className="mr-2 h-4 w-4" />Edit</Link></Button>
                      <Button variant="ghost" size="icon" className="text-red-600" onClick={() => setDeleteTarget({ id: event.$id, type: "event", name: event.eventName })}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : <EmptyState icon={CalendarDays} title="No events yet" description="Create the next school activity." />}
        </TabsContent>
      </Tabs>

      <Dialog open={Boolean(assignmentClass)} onOpenChange={(open) => !open && setAssignmentClass(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Class Teacher</DialogTitle>
            <DialogDescription>
              Choose the staff member responsible for {assignmentClass?.name}. The previous teacher will be replaced immediately.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium">New class teacher</label>
              <Select1 value={selectedTeacherId} onValueChange={setSelectedTeacherId}>
                <SelectTrigger className="mt-2"><SelectValue1 placeholder="Choose a staff member" /></SelectTrigger>
                <SelectContent>
                  {staff.map((member) => (
                    <SelectItem key={member.$id} value={member.$id}>
                      {member.firstName} {member.surname} — {member.position}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select1>
            </div>
            {selectedTeacherId && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm dark:border-emerald-900/60 dark:bg-emerald-950/25">
                {(() => {
                  const teacher = staff.find((member) => member.$id === selectedTeacherId)
                  const workload = classesByTeacher.get(selectedTeacherId)?.length || 0
                  return teacher ? (
                    <div className="flex items-center justify-between gap-4">
                      <div><p className="font-semibold">{teacher.firstName} {teacher.surname}</p><p className="text-stone-500 dark:text-slate-400">{teacher.position}</p></div>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-medium dark:bg-slate-900">{workload} current class{workload === 1 ? "" : "es"}</span>
                    </div>
                  ) : null
                })()}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAssignmentClass(null)}>Cancel</Button>
              <Button onClick={assignTeacher} disabled={!selectedTeacherId || isAssigningTeacher}>
                <UserRoundCheck className="mr-2 h-4 w-4" />
                {isAssigningTeacher ? "Changing…" : "Confirm Teacher"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Assigned teachers and classes containing students cannot be deleted. Reassign them first to protect school records.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deleteItem} disabled={isDeleting} className="bg-red-600 text-white hover:bg-red-700">
              {isDeleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function HeroMetric({ label, value, loading }: { label: string; value: number; loading: boolean }) {
  return (
    <div className="rounded-2xl border border-emerald-800/70 bg-slate-950/20 px-3 py-3 backdrop-blur-sm">
      <p className="text-[10px] uppercase tracking-[0.16em] text-emerald-50/65">{label}</p>
      {loading ? <Skeleton className="mt-2 h-7 w-12 bg-emerald-950/70" /> : <p className="mt-1 text-2xl font-bold">{value}</p>}
    </div>
  )
}

function SectionHeader({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-700/70 dark:text-emerald-300/70">{eyebrow}</p>
        <h2 className="mt-1 text-2xl font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-stone-500 dark:text-slate-400">{description}</p>
      </div>
      {actions}
    </div>
  )
}

function SearchField({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <div className="relative min-w-[220px]">
      <Search className="absolute left-3 top-3.5 h-4 w-4 text-stone-400" />
      <Input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="pl-9" />
    </div>
  )
}

function CardGridSkeleton() {
  return <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((item) => <Skeleton key={item} className="h-[320px] rounded-[28px]" />)}</div>
}

function EmptyState({ icon: Icon, title, description }: { icon: React.ComponentType<{ className?: string }>; title: string; description: string }) {
  return (
    <div className="rounded-[28px] border border-dashed border-stone-300 px-6 py-14 text-center dark:border-slate-700">
      <Icon className="mx-auto h-8 w-8 text-stone-400" />
      <h3 className="mt-3 text-lg font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-stone-500 dark:text-slate-400">{description}</p>
    </div>
  )
}

function formatAgeRange(classroom: IClass) {
  if (classroom.ageUnit === "months") return `${classroom.ageStart}–${classroom.ageEnd} months`
  if (classroom.ageStart === classroom.ageEnd) return `${classroom.ageStart} year${classroom.ageStart === 1 ? "" : "s"}`
  return `${classroom.ageStart}–${classroom.ageEnd} years`
}
