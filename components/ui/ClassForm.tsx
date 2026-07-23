"use client"

import { useEffect, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CheckCircle2, Loader2, UserRound, UsersRound } from "lucide-react"
import { useForm } from "react-hook-form"
import { useDispatch } from "react-redux"
import { z } from "zod"

import { Button } from "@/components/ui/button"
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
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Select1,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue1,
} from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { newClass } from "@/lib/actions/user.actions"
import { fetchClasses } from "@/lib/features/classes/classesSlice"
import { AppDispatch } from "@/lib/store"
import { classFormSchema, IStuff } from "@/lib/utils"

const ageGroups = [
  { value: "3:12:months", label: "Babies · 3–12 months" },
  { value: "1:1:years", label: "1 year" },
  { value: "2:2:years", label: "2 years" },
  { value: "3:3:years", label: "3 years" },
  { value: "4:4:years", label: "4 years" },
  { value: "5:5:years", label: "5 years" },
  { value: "6:6:years", label: "6 years" },
  { value: "7:12:years", label: "7 years and older" },
]

const schema = classFormSchema()
type ClassFormValues = z.infer<typeof schema>

export default function ClassForm({ onComplete }: { onComplete?: () => void }) {
  const [staff, setStaff] = useState<IStuff[]>([])
  const [staffLoading, setStaffLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [continueOpen, setContinueOpen] = useState(false)
  const dispatch = useDispatch<AppDispatch>()
  const { toast } = useToast()

  const form = useForm<ClassFormValues>({
    resolver: zodResolver(schema),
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
    async function loadStaff() {
      try {
        const response = await fetch("/api/staff")
        if (!response.ok) throw new Error("Could not load the staff directory.")
        setStaff(await response.json())
      } catch (error) {
        toast({
          title: "Staff could not be loaded",
          description: error instanceof Error ? error.message : "Please try again.",
          variant: "destructive",
        })
      } finally {
        setStaffLoading(false)
      }
    }

    loadStaff()
  }, [toast])

  const selectedTeacher = staff.find(
    (member) => member.$id === form.watch("teacherId")
  )

  function selectAgeGroup(value: string) {
    const [ageStart, ageEnd, ageUnit] = value.split(":")
    form.setValue("ageStart", Number(ageStart), { shouldDirty: true, shouldValidate: true })
    form.setValue("ageEnd", Number(ageEnd), { shouldDirty: true, shouldValidate: true })
    form.setValue("ageUnit", ageUnit as "months" | "years", {
      shouldDirty: true,
      shouldValidate: true,
    })
  }

  function selectTeacher(teacherId: string) {
    const teacher = staff.find((member) => member.$id === teacherId)
    if (!teacher) return

    form.setValue("teacherId", teacher.$id, { shouldDirty: true, shouldValidate: true })
    form.setValue("teacherName", `${teacher.firstName} ${teacher.surname}`, {
      shouldDirty: true,
      shouldValidate: true,
    })
  }

  async function createClass() {
    setSubmitting(true)
    try {
      await newClass(form.getValues())
      await dispatch(fetchClasses())
      setConfirmOpen(false)
      setContinueOpen(true)
      toast({
        title: "Class created",
        description: `${form.getValues("name")} is ready for student placement.`,
      })
    } catch (error) {
      toast({
        title: "Class could not be created",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  function resetForAnotherClass() {
    form.reset()
    setContinueOpen(false)
  }

  return (
    <>
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Create {form.getValues("name")}?</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedTeacher
                ? `${selectedTeacher.firstName} ${selectedTeacher.surname} will be assigned as the class teacher.`
                : "Review the class details before continuing."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>Go back</AlertDialogCancel>
            <AlertDialogAction onClick={createClass} disabled={submitting}>
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create class
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={continueOpen} onOpenChange={setContinueOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <AlertDialogTitle>Class created successfully</AlertDialogTitle>
            <AlertDialogDescription>
              Add another class or return to the classroom overview.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={onComplete}>View classes</AlertDialogCancel>
            <AlertDialogAction onClick={resetForAnotherClass}>Add another</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Form {...form}>
        <form
          className="space-y-6"
          onSubmit={form.handleSubmit(() => setConfirmOpen(true))}
        >
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Class name</FormLabel>
                <FormControl>
                  <Input placeholder="e.g. Little Explorers" autoComplete="off" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="ageStart"
              render={() => (
                <FormItem>
                  <FormLabel>Age group</FormLabel>
                  <Select1 onValueChange={selectAgeGroup}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue1 placeholder="Choose an age group" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {ageGroups.map((group) => (
                        <SelectItem key={group.value} value={group.value}>
                          {group.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select1>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="teacherId"
              render={() => (
                <FormItem>
                  <FormLabel>Class teacher</FormLabel>
                  <Select1 onValueChange={selectTeacher} disabled={staffLoading || staff.length === 0}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue1
                          placeholder={staffLoading ? "Loading staff…" : "Choose a teacher"}
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {staff.map((member) => (
                        <SelectItem key={member.$id} value={member.$id}>
                          {member.firstName} {member.surname}
                          {member.position ? ` · ${member.position}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select1>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {selectedTeacher && (
            <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 dark:bg-emerald-950/30">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-200">
                <UserRound className="h-5 w-5" />
              </div>
              <div>
                <p className="font-medium">
                  {selectedTeacher.firstName} {selectedTeacher.surname}
                </p>
                <p className="text-sm text-muted-foreground">
                  {selectedTeacher.position || "Staff member"} will lead this class
                </p>
              </div>
            </div>
          )}

          {!staffLoading && staff.length === 0 && (
            <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              <UsersRound className="mt-0.5 h-5 w-5 shrink-0" />
              Add a staff member before creating a class so the class always has a responsible teacher.
            </div>
          )}

          <Button className="w-full" type="submit" disabled={staffLoading || staff.length === 0}>
            Review and create class
          </Button>
        </form>
      </Form>
    </>
  )
}
