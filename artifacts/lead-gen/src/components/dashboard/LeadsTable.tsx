import { Lead } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Building2, Globe, Phone, FileX, ExternalLink } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { motion } from "framer-motion";

interface LeadsTableProps {
  leads: Lead[];
  isLoading: boolean;
}

export function LeadsTable({ leads, isLoading }: LeadsTableProps) {
  if (isLoading) {
    return (
      <Card className="glass-card p-12 flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
        <p className="text-muted-foreground font-medium">Loading leads data...</p>
      </Card>
    );
  }

  if (leads.length === 0) {
    return (
      <Card className="glass-card p-16 flex flex-col items-center justify-center text-center border-dashed border-2 border-white/10">
        <div className="w-16 h-16 rounded-2xl bg-secondary/50 flex items-center justify-center mb-4">
          <FileX className="w-8 h-8 text-muted-foreground" />
        </div>
        <h3 className="text-xl font-bold text-foreground mb-2">No leads found yet</h3>
        <p className="text-muted-foreground max-w-md mx-auto">
          Enter a prompt above and start the agent to begin discovering and contacting businesses automatically.
        </p>
      </Card>
    );
  }

  return (
    <div className="rounded-xl border border-white/10 overflow-hidden glass-card">
      <Table>
        <TableHeader className="bg-white/[0.02]">
          <TableRow className="hover:bg-transparent border-white/10">
            <TableHead className="w-[300px]">Business</TableHead>
            <TableHead>Contact Info</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Date</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {leads.map((lead, i) => (
            <TableRow 
              key={lead.id} 
              className="group border-white/10 hover:bg-white/[0.02] transition-colors"
            >
              <TableCell className="font-medium">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-white/5 border border-white/10 mt-0.5 group-hover:bg-primary/10 group-hover:text-primary group-hover:border-primary/20 transition-colors">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-foreground font-semibold">{lead.businessName}</div>
                    <div className="text-xs text-muted-foreground mt-1 line-clamp-1 max-w-[250px]" title={lead.prompt}>
                      {lead.prompt}
                    </div>
                  </div>
                </div>
              </TableCell>
              
              <TableCell>
                <div className="space-y-1.5">
                  {lead.website ? (
                    <a 
                      href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-sm text-blue-400 hover:text-blue-300 transition-colors w-fit"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span className="truncate max-w-[200px]">{lead.website.replace(/^https?:\/\//, '')}</span>
                      <ExternalLink className="w-3 h-3 opacity-0 -ml-1 group-hover:opacity-100 transition-all" />
                    </a>
                  ) : (
                    <span className="flex items-center gap-2 text-sm text-muted-foreground/50">
                      <Globe className="w-3.5 h-3.5" /> No website
                    </span>
                  )}
                  
                  {lead.phone ? (
                    <span className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Phone className="w-3.5 h-3.5" /> {lead.phone}
                    </span>
                  ) : (
                    <span className="flex items-center gap-2 text-sm text-muted-foreground/50">
                      <Phone className="w-3.5 h-3.5" /> No phone
                    </span>
                  )}
                </div>
              </TableCell>
              
              <TableCell>
                {lead.status === "contacted" && (
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 px-2.5 py-0.5">
                    Contacted
                  </Badge>
                )}
                {lead.status === "failed" && (
                  <Badge variant="outline" className="bg-rose-500/10 text-rose-400 border-rose-500/20 px-2.5 py-0.5">
                    Failed
                  </Badge>
                )}
                {lead.status === "pending" && (
                  <Badge variant="outline" className="bg-amber-500/10 text-amber-400 border-amber-500/20 px-2.5 py-0.5">
                    Pending
                  </Badge>
                )}
              </TableCell>
              
              <TableCell className="text-right text-muted-foreground text-sm">
                {format(new Date(lead.createdAt), "MMM d, yyyy")}
                <div className="text-xs text-muted-foreground/60 mt-0.5">
                  {format(new Date(lead.createdAt), "h:mm a")}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
