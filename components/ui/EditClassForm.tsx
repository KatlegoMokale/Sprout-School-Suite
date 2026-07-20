"use client"

import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Button } from "@/components/ui/button"
import { Form } from "@/components/ui/form"
import CustomInput from "@/components/ui/CustomInput"
import { toast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import Link from "next/link"
import { Select1, SelectContent, SelectItem, SelectTrigger, SelectValue1 } from "@/components/ui/select"

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  ageStart: z.number().min(0).max(12),
  ageEnd: z.number().min(0).max(12),
  ageUnit: z.enum(["months", "years"]),
  teacherId: z.string().min(1, "Teacher ID is required"),
  teacherName: z.string().min(1, "Teacher name is required"),
}).refine((value) => value.ageEnd >= value.ageStart, {
  message: "Ending age must be equal to or greater than starting age",
  path: ["ageEnd"],
})

export default function EditClassForm({ params }: { params: { id: string } }) {
  const [isLoading, setIsLoading] = useState(false)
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
    const fetchClass = async () => {
      setIsLoading(true)
      try {
        const response = await fetch(`/api/class/${params.id}`)
        if (!response.ok) throw new Error("Failed to fetch class")
        const classData = await response.json()

        form.reset({
          name: classData.name,
          ageStart: classData.ageStart,
          ageEnd: classData.ageEnd,
          ageUnit: classData.ageUnit,
          teacherId: classData.teacherId,
          teacherName: classData.teacherName,
        })
      } catch (error) {
        console.error("Error fetching class:", error)
        setError("Failed to fetch class data")
      } finally {
        setIsLoading(false)
      }
    }

    fetchClass()
  }, [params.id, form])

  const onSubmit = async (data: z.infer<typeof formSchema>) => {
    setIsLoading(true)
    try {
      const response = await fetch(`/api/class/${params.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const responseBody = await response.json().catch(() => ({}))
        throw new Error(responseBody.message || "Failed to update class")
      }

      toast({
        title: "Success",
        description: "Class updated successfully",
      })
      router.push("/manage-school")
    } catch (error) {
      console.error("Error updating class:", error)
      const message = error instanceof Error ? error.message : "Failed to update class"
      setError(message)
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (error) {
    return <div className="text-red-500">{error}</div>
  }

  return (
    <div className="container mx-auto py-10">
      <Link href="/manage-school" className="flex items-center text-sm text-muted-foreground hover:text-primary transition-colors mb-6">
        <ChevronLeft className="mr-2 h-4 w-4" />
        Back to Manage School
      </Link>
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold mb-6">Edit Class</h1>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <CustomInput
              control={form.control}
              name="name"
              label="Class Name"
              placeholder="Enter class name"
            />
            <CustomInput
              control={form.control}
              name="ageStart"
              type="number"
              label="Starting Age"
              placeholder="Enter starting age"
            />
            <CustomInput
              control={form.control}
              name="ageEnd"
              type="number"
              label="Ending Age"
              placeholder="Enter ending age"
            />
            <Select1
              value={form.watch("ageUnit")}
              onValueChange={(value) => form.setValue("ageUnit", value as "months" | "years", { shouldValidate: true })}
            >
              <SelectTrigger>
                <SelectValue1 placeholder="Select age unit" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="months">Months</SelectItem>
                <SelectItem value="years">Years</SelectItem>
              </SelectContent>
            </Select1>
            <CustomInput
              control={form.control}
              name="teacherId"
              label="Teacher ID"
              placeholder="Enter teacher ID"
            />
            <CustomInput
              control={form.control}
              name="teacherName"
              label="Teacher Name"
              placeholder="Enter teacher name"
            />
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Updating..." : "Update Class"}
            </Button>
          </form>
        </Form>
      </div>
    </div>
  )
}
