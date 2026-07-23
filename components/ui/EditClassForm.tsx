"use client"

import { useEffect, useMemo, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, BookOpen, Check, Save, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Form } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Select1, SelectContent, SelectItem, SelectTrigger, SelectValue1 } from "@/components/ui/select"
import { toast } from "@/hooks/use-toast"
import { classFormSchema, type IStuff } from "@/lib/utils"

const formSchema = classFormSchema()

export default function EditClassForm({ params }: { params: { id: string } }) {
  const [teachers, setTeachers] = useState<IStuff[]>([])
  const [studentCount, setStudentCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      ageStart: 0,
      ageEnd: 0,
      ageUnit: "years",
      teacherId: "",
      teacherName: "",
    },
  })

  useEffect(() => {
    const loadClass = async () => {
      setIsLoading(true)
      setError(null)
      try {
        const [classResponse, staffResponse, studentsResponse] = await Promise.all([
          fetch(`/api/class/${params.id}`),
          fetch("/api/staff"),
          fetch("/api/students"),
        ])
        if (!classResponse.ok || !staffResponse.ok || !studentsResponse.ok) {
          throw new Error("Class information could not be loaded.")
        }
        const [classData, staffData, studentsData] = await Promise.all([
          classResponse.json(),
          staffResponse.json(),
          studentsResponse.json(),
        ])
        setTeachers(staffData)
        setStudentCount(studentsData.filter((student: { studentClass?: string }) => student.studentClass === params.id).length)
        form.reset({
          name: classData.name,
          ageStart: Number(classData.ageStart),
          ageEnd: Number(classData.ageEnd),
          ageUnit: classData.ageUnit,
          teacherId: classData.teacherId,
          teacherName: classData.teacherName,
        })
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : "Class information could not be loaded.")
      } finally {
        setIsLoading(false)
      }
    }
    loadClass()
  }, [form, params.id])

  const selectedTeacherId = form.watch("teacherId")
  const selectedTeacher = useMemo(
    () => teachers.find((teacher) => teacher.$id === selectedTeacherId),
    [selectedTeacherId, teachers]
  )

  const changeTeacher = (teacherId: string) => {
    const teacher = teachers.find((item) => item.$id === teacherId)
    if (!teacher) return
    form.setValue("teacherId", teacher.$id, { shouldDirty: true, shouldValidate: true })
    form.setValue("teacherName", `${teacher.firstName} ${teacher.surname}`, {
      shouldDirty: true,
      shouldValidate: true,
    })
  }

  const onSubmit = async (data: z.infer<typeof formSchema>) => {
    setIsSaving(true)
    setError(null)
    try {
      const response = await fetch(`/api/class/${params.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || "Failed to update class.")
      toast({
        title: "Class Updated",
        description: `${data.name} is now assigned to ${data.teacherName}.`,
      })
      router.push("/manage-school")
      router.refresh()
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Failed to update class."
      setError(message)
      toast({ title: "Unable to Update Class", description: message, variant: "destructive" })
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-8">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-[520px] rounded-[28px]" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <Link href="/manage-school" className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-900 dark:text-emerald-300">
        <ArrowLeft className="h-4 w-4" />
        Classes and teachers
      </Link>

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-stone-200/80 bg-gradient-to-r from-emerald-50 to-amber-50 dark:border-slate-700 dark:from-emerald-950/30 dark:to-amber-950/20">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-700 dark:text-emerald-300">Class settings</p>
              <CardTitle className="mt-2 text-3xl">Edit class and teacher</CardTitle>
              <p className="mt-2 text-sm text-stone-500 dark:text-slate-400">Change the teacher, class name, or age range from one screen.</p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white/75 px-4 py-3 dark:border-slate-700 dark:bg-slate-900/70">
              <p className="text-xs text-stone-500 dark:text-slate-400">Students currently assigned</p>
              <p className="mt-1 text-2xl font-bold">{studentCount}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {error && (
            <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
              {error}
            </div>
          )}

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-7">
              <div>
                <Label htmlFor="className">Class name</Label>
                <Input
                  id="className"
                  value={form.watch("name")}
                  onChange={(event) => form.setValue("name", event.target.value, { shouldDirty: true, shouldValidate: true })}
                  placeholder="e.g. Little Explorers"
                  className="mt-2"
                />
                {form.formState.errors.name && <p className="mt-2 text-sm text-red-600">{form.formState.errors.name.message}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label htmlFor="ageStart">Starting age</Label>
                  <Input
                    id="ageStart"
                    type="number"
                    min={0}
                    max={12}
                    value={form.watch("ageStart")}
                    onChange={(event) => form.setValue("ageStart", Number(event.target.value), { shouldDirty: true, shouldValidate: true })}
                    className="mt-2"
                  />
                </div>
                <div>
                  <Label htmlFor="ageEnd">Ending age</Label>
                  <Input
                    id="ageEnd"
                    type="number"
                    min={0}
                    max={12}
                    value={form.watch("ageEnd")}
                    onChange={(event) => form.setValue("ageEnd", Number(event.target.value), { shouldDirty: true, shouldValidate: true })}
                    className="mt-2"
                  />
                </div>
                <div>
                  <Label>Age unit</Label>
                  <Select1 value={form.watch("ageUnit")} onValueChange={(value) => form.setValue("ageUnit", value as "months" | "years", { shouldDirty: true, shouldValidate: true })}>
                    <SelectTrigger className="mt-2"><SelectValue1 /></SelectTrigger>
                    <SelectContent><SelectItem value="months">Months</SelectItem><SelectItem value="years">Years</SelectItem></SelectContent>
                  </Select1>
                </div>
              </div>
              {form.formState.errors.ageEnd && <p className="text-sm text-red-600">{form.formState.errors.ageEnd.message}</p>}

              <div className="rounded-[24px] border border-emerald-200/70 bg-emerald-50/55 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                <div className="mb-4 flex items-center gap-3">
                  <span className="rounded-xl bg-emerald-600 p-2 text-white"><UserRound className="h-5 w-5" /></span>
                  <div>
                    <h2 className="font-semibold">Class teacher</h2>
                    <p className="text-xs text-stone-500 dark:text-slate-400">Choose from the staff directory—no teacher IDs are required.</p>
                  </div>
                </div>
                <Select1 value={selectedTeacherId} onValueChange={changeTeacher}>
                  <SelectTrigger className="w-full"><SelectValue1 placeholder="Select a teacher" /></SelectTrigger>
                  <SelectContent>
                    {teachers.map((teacher) => (
                      <SelectItem key={teacher.$id} value={teacher.$id}>
                        {teacher.firstName} {teacher.surname} — {teacher.position}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select1>
                {selectedTeacher && (
                  <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-200/70 bg-white/70 p-4 dark:border-emerald-900/60 dark:bg-slate-900/60">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                      {selectedTeacher.firstName[0]}{selectedTeacher.surname[0]}
                    </span>
                    <div>
                      <p className="font-semibold">{selectedTeacher.firstName} {selectedTeacher.surname}</p>
                      <p className="text-sm text-stone-500 dark:text-slate-400">{selectedTeacher.position}</p>
                    </div>
                    <Check className="ml-auto h-5 w-5 text-emerald-600" />
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" asChild><Link href="/manage-school">Cancel</Link></Button>
                <Button type="submit" disabled={isSaving || !form.formState.isDirty}>
                  <Save className="mr-2 h-4 w-4" />
                  {isSaving ? "Saving changes…" : "Save class changes"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  )
}
