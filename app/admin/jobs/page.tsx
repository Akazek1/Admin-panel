"use client"

import React, { useMemo, useState } from "react"
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query"
import { Archive, ArchiveRestore, Loader2, Pencil, Search } from "lucide-react"
import { getAdminJobs, setAdminJobStatus, updateAdminJob, type AdminJob } from "@/lib/api"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "@/components/ui/use-toast"
import { useCan } from "@/lib/admin-access"
import { formatDate } from "@/lib/utils"

const STATUSES = ["ALL", "OPEN", "CLOSED", "AWARDED", "CANCELLED"] as const

function posterName(job: AdminJob) {
  if (!job.employer) return "Unknown"
  return [job.employer.firstName, job.employer.lastName].filter(Boolean).join(" ") || job.employer.phoneNumber || "Unknown"
}

export default function JobsPage() {
  const can = useCan()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("ALL")
  const [search, setSearch] = useState("")
  const [editing, setEditing] = useState<AdminJob | null>(null)

  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ["admin-jobs", status],
    queryFn: () => getAdminJobs(status),
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin-jobs"] })

  const statusMutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: AdminJob["status"] }) => setAdminJobStatus(id, next),
    onSuccess: (_d, v) => {
      toast({ title: v.next === "CLOSED" ? "Job post archived" : "Job post reopened" })
      refresh()
    },
    onError: () => toast({ title: "Could not update the job post", variant: "destructive" }),
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return jobs
    return jobs.filter((j) => j.title.toLowerCase().includes(q) || posterName(j).toLowerCase().includes(q))
  }, [jobs, search])

  return (
    <div className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Job posts</h1>
          <p className="text-sm text-muted-foreground">Archive, reopen or edit job posts. Archived posts disappear from Find work.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title or poster" className="w-60 pl-8" />
          </div>
          <Select value={status} onValueChange={(v) => setStatus(v as (typeof STATUSES)[number])}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{s === "ALL" ? "All statuses" : s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">No job posts found.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr>
                <th className="px-3 py-2 font-medium">Title</th>
                <th className="px-3 py-2 font-medium">Posted by</th>
                <th className="px-3 py-2 font-medium">Category</th>
                <th className="px-3 py-2 font-medium">Budget (RWF)</th>
                <th className="px-3 py-2 font-medium">Interest</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Created</th>
                <th className="px-3 py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((job) => (
                <tr key={job.id} className="border-t">
                  <td className="max-w-[260px] px-3 py-2 font-medium"><span className="line-clamp-2">{job.title}</span></td>
                  <td className="px-3 py-2">{posterName(job)}</td>
                  <td className="px-3 py-2">{job.category?.name}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {job.budgetMin || job.budgetMax
                      ? `${job.budgetMin?.toLocaleString() ?? "–"} – ${job.budgetMax?.toLocaleString() ?? "–"}`
                      : "–"}
                  </td>
                  <td className="px-3 py-2">{job._count?.applications ?? 0}</td>
                  <td className="px-3 py-2"><Badge variant={job.status === "OPEN" ? "default" : "secondary"}>{job.status}</Badge></td>
                  <td className="px-3 py-2 whitespace-nowrap">{formatDate(job.createdAt)}</td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1">
                      {can("services.edit") && (
                        <>
                          <Button variant="ghost" size="sm" onClick={() => setEditing(job)}>
                            <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                          </Button>
                          {job.status === "OPEN" ? (
                            <Button variant="outline" size="sm" disabled={statusMutation.isPending}
                              onClick={() => statusMutation.mutate({ id: job.id, next: "CLOSED" })}>
                              <Archive className="mr-1 h-3.5 w-3.5" /> Archive
                            </Button>
                          ) : job.status === "CLOSED" ? (
                            <Button variant="outline" size="sm" disabled={statusMutation.isPending}
                              onClick={() => statusMutation.mutate({ id: job.id, next: "OPEN" })}>
                              <ArchiveRestore className="mr-1 h-3.5 w-3.5" /> Reopen
                            </Button>
                          ) : null}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <EditJobDialog
          job={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            toast({ title: "Job post updated" })
            refresh()
          }}
        />
      )}
    </div>
  )
}

function EditJobDialog({ job, onClose, onSaved }: { job: AdminJob; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(job.title)
  const [description, setDescription] = useState(job.description)
  const [budgetMin, setBudgetMin] = useState(job.budgetMin?.toString() ?? "")
  const [budgetMax, setBudgetMax] = useState(job.budgetMax?.toString() ?? "")
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (!title.trim() || !description.trim()) {
      toast({ title: "Title and description are required", variant: "destructive" })
      return
    }
    const min = budgetMin.trim() ? Number(budgetMin) : null
    const max = budgetMax.trim() ? Number(budgetMax) : null
    if ((min !== null && Number.isNaN(min)) || (max !== null && Number.isNaN(max))) {
      toast({ title: "Budget must be a number", variant: "destructive" })
      return
    }
    setSaving(true)
    try {
      await updateAdminJob(job.id, { title: title.trim(), description: description.trim(), budgetMin: min, budgetMax: max })
      onSaved()
    } catch {
      toast({ title: "Could not save the job post", variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit job post</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="job-title">Title</Label>
            <Input id="job-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-description">Description</Label>
            <Textarea id="job-description" rows={6} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="job-min">Budget min (RWF)</Label>
              <Input id="job-min" inputMode="numeric" value={budgetMin} onChange={(e) => setBudgetMin(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-max">Budget max (RWF)</Label>
              <Input id="job-max" inputMode="numeric" value={budgetMax} onChange={(e) => setBudgetMax(e.target.value)} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
