"use client"

import { useRef, useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileUp,
  Loader2,
  Upload,
  XCircle,
} from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const STAFF_HEADERS = [
  "firstName",
  "secondName",
  "dateOfBirth",
  "idNumber",
  "position",
  "startDate",
  "contact",
  "address1",
  "surname",
  "gender",
  "email",
] as const

type StaffHeader = (typeof STAFF_HEADERS)[number]
type StaffRecord = Record<StaffHeader, string>

interface ParsedStaff {
  rowNumber: number
  data: StaffRecord
  errors: string[]
}

interface ImportResult {
  staff: ParsedStaff
  status: "success" | "error"
  message: string
}

interface CsvStaffImportProps {
  onImportComplete?: () => void
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let value = ""
  let inQuotes = false

  for (let index = 0; index < text.length; index++) {
    const character = text[index]

    if (character === '"') {
      if (inQuotes && text[index + 1] === '"') {
        value += '"'
        index++
      } else {
        inQuotes = !inQuotes
      }
    } else if (character === "," && !inQuotes) {
      row.push(value.trim())
      value = ""
    } else if ((character === "\n" || character === "\r") && !inQuotes) {
      if (character === "\r" && text[index + 1] === "\n") index++
      row.push(value.trim())
      if (row.some((cell) => cell !== "")) rows.push(row)
      row = []
      value = ""
    } else {
      value += character
    }
  }

  row.push(value.trim())
  if (row.some((cell) => cell !== "")) rows.push(row)
  return rows
}

function normalizeDate(value: string): string {
  const trimmed = value.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed

  const match = trimmed.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/)
  if (!match) return trimmed

  const [, day, month, year] = match
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
}

function validateStaff(data: StaffRecord): string[] {
  const errors: string[] = []
  const requiredFields = STAFF_HEADERS.filter((header) => header !== "secondName")

  for (const field of requiredFields) {
    if (!data[field]) errors.push(`${field} is required`)
  }

  if (data.firstName && data.firstName.length < 3) errors.push("firstName must have at least 3 characters")
  if (data.surname && data.surname.length < 3) errors.push("surname must have at least 3 characters")
  if (data.address1 && data.address1.length < 3) errors.push("address1 must have at least 3 characters")
  if (data.idNumber && data.idNumber.length !== 13) errors.push("idNumber must be exactly 13 characters")
  if (data.contact && data.contact.length !== 10) errors.push("contact must be exactly 10 characters")
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.push("email is invalid")
  if (data.dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(data.dateOfBirth)) errors.push("dateOfBirth must use YYYY-MM-DD or DD/MM/YYYY")
  if (data.startDate && !/^\d{4}-\d{2}-\d{2}$/.test(data.startDate)) errors.push("startDate must use YYYY-MM-DD or DD/MM/YYYY")

  return errors
}

function buildStaffRows(text: string): { rows: ParsedStaff[]; error?: string } {
  const csvRows = parseCsv(text.replace(/^\uFEFF/, ""))
  if (csvRows.length < 2) return { rows: [], error: "The CSV must contain a header and at least one staff row." }

  const headers = csvRows[0].map((header) => header.trim())
  const missingHeaders = STAFF_HEADERS.filter((header) => !headers.includes(header))
  if (missingHeaders.length > 0) {
    return { rows: [], error: `Missing required columns: ${missingHeaders.join(", ")}` }
  }

  const indexes = Object.fromEntries(
    STAFF_HEADERS.map((header) => [header, headers.indexOf(header)])
  ) as Record<StaffHeader, number>

  const rows = csvRows.slice(1).map((values, index) => {
    const data = Object.fromEntries(
      STAFF_HEADERS.map((header) => {
        let value = values[indexes[header]]?.trim() || ""
        if (header === "dateOfBirth" || header === "startDate") value = normalizeDate(value)
        if (header === "email") value = value.toLowerCase()
        return [header, value]
      })
    ) as StaffRecord

    return { rowNumber: index + 2, data, errors: validateStaff(data) }
  })

  const emailCounts = rows.reduce<Record<string, number>>((counts, row) => {
    if (row.data.email) counts[row.data.email] = (counts[row.data.email] || 0) + 1
    return counts
  }, {})

  return {
    rows: rows.map((row) =>
      emailCounts[row.data.email] > 1
        ? { ...row, errors: [...row.errors, "email is duplicated in this CSV"] }
        : row
    ),
  }
}

export default function CsvStaffImport({ onImportComplete }: CsvStaffImportProps) {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<"upload" | "preview" | "results">("upload")
  const [fileName, setFileName] = useState("")
  const [fileError, setFileError] = useState("")
  const [staffRows, setStaffRows] = useState<ParsedStaff[]>([])
  const [results, setResults] = useState<ImportResult[]>([])
  const [progress, setProgress] = useState(0)
  const [isImporting, setIsImporting] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const validRows = staffRows.filter((row) => row.errors.length === 0)

  const reset = () => {
    setStep("upload")
    setFileName("")
    setFileError("")
    setStaffRows([])
    setResults([])
    setProgress(0)
    setIsImporting(false)
    if (inputRef.current) inputRef.current.value = ""
  }

  const readFile = (file: File) => {
    setFileName(file.name)
    setFileError("")
    const reader = new FileReader()
    reader.onload = () => {
      const parsed = buildStaffRows(String(reader.result || ""))
      setStaffRows(parsed.rows)
      setFileError(parsed.error || "")
      setStep("preview")
    }
    reader.onerror = () => setFileError("The selected file could not be read.")
    reader.readAsText(file)
  }

  const importStaff = async () => {
    setIsImporting(true)
    setProgress(0)
    const importResults: ImportResult[] = []

    for (let index = 0; index < validRows.length; index++) {
      const staff = validRows[index]
      try {
        const response = await fetch("/api/staff", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(staff.data),
        })
        const responseBody = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(responseBody.message || "Import failed")
        importResults.push({ staff, status: "success", message: "Imported successfully" })
      } catch (error) {
        importResults.push({
          staff,
          status: "error",
          message: error instanceof Error ? error.message : "Import failed",
        })
      }
      setProgress(Math.round(((index + 1) / validRows.length) * 100))
    }

    setResults(importResults)
    setStep("results")
    setIsImporting(false)
    onImportComplete?.()
  }

  const successfulImports = results.filter((result) => result.status === "success").length

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { setOpen(nextOpen); if (!nextOpen) reset() }}>
      <DialogTrigger asChild>
        <Button size="lg" variant="outline">
          <FileUp className="mr-2 h-5 w-5" />
          Import Staff CSV
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[85vh] max-w-5xl flex-col">
        <DialogHeader>
          <DialogTitle>Import Staff from CSV</DialogTitle>
          <DialogDescription>
            Upload a comma-separated CSV using the provided staff column names.
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <div className="space-y-4 py-6">
            <button
              type="button"
              className="w-full rounded-lg border-2 border-dashed p-12 text-center transition-colors hover:border-emerald-500 hover:bg-emerald-50"
              onClick={() => inputRef.current?.click()}
            >
              <Upload className="mx-auto mb-4 h-10 w-10 text-gray-500" />
              <span className="block text-lg font-medium">Choose your staff CSV file</span>
              <span className="mt-1 block text-sm text-gray-500">Addresses containing commas must be wrapped in double quotes.</span>
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              aria-label="Upload staff CSV"
              onChange={(event) => { const file = event.target.files?.[0]; if (file) readFile(file) }}
            />
            <Button variant="ghost" asChild>
              <a href="/staff-import-template.csv" download>
                <Download className="mr-2 h-4 w-4" />
                Download CSV template
              </a>
            </Button>
          </div>
        )}

        {step === "preview" && (
          <div className="flex min-h-0 flex-1 flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{fileName}</Badge>
              <Badge variant="outline">{validRows.length} valid</Badge>
              <Badge variant={staffRows.length === validRows.length ? "outline" : "destructive"}>
                {staffRows.length - validRows.length} invalid
              </Badge>
            </div>

            {fileError && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>CSV format error</AlertTitle>
                <AlertDescription>{fileError}</AlertDescription>
              </Alert>
            )}

            {!fileError && (
              <ScrollArea className="max-h-[430px] rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Row</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Date of Birth</TableHead>
                      <TableHead>Position</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {staffRows.map((staff) => (
                      <TableRow key={staff.rowNumber}>
                        <TableCell>{staff.rowNumber}</TableCell>
                        <TableCell>{staff.data.firstName} {staff.data.secondName} {staff.data.surname}</TableCell>
                        <TableCell>{staff.data.dateOfBirth}</TableCell>
                        <TableCell>{staff.data.position}</TableCell>
                        <TableCell>{staff.data.contact}</TableCell>
                        <TableCell>{staff.data.email}</TableCell>
                        <TableCell>
                          {staff.errors.length === 0 ? (
                            <Badge variant="outline">Ready</Badge>
                          ) : (
                            <span className="text-sm text-red-600">{staff.errors.join("; ")}</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}

            {isImporting && <Progress value={progress} />}
            <DialogFooter>
              <Button variant="outline" onClick={reset} disabled={isImporting}>Choose another file</Button>
              <Button onClick={importStaff} disabled={validRows.length === 0 || isImporting}>
                {isImporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Import {validRows.length} staff member{validRows.length === 1 ? "" : "s"}
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === "results" && (
          <div className="flex min-h-0 flex-1 flex-col gap-4">
            <Alert>
              <CheckCircle2 className="h-4 w-4" />
              <AlertTitle>Import complete</AlertTitle>
              <AlertDescription>
                {successfulImports} imported and {results.length - successfulImports} failed.
              </AlertDescription>
            </Alert>
            <ScrollArea className="max-h-[430px] rounded-md border p-3">
              <div className="space-y-2">
                {results.map((result) => (
                  <div key={result.staff.rowNumber} className="flex items-start gap-2 rounded-md border p-3">
                    {result.status === "success" ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 text-red-600" />
                    )}
                    <div>
                      <p className="font-medium">{result.staff.data.firstName} {result.staff.data.surname}</p>
                      <p className="text-sm text-gray-500">{result.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <DialogFooter>
              <Button onClick={() => setOpen(false)}>Done</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
