import { Lead } from "@workspace/api-client-react";
import { Users, CheckCircle2, XCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";

interface StatsOverviewProps {
  leads: Lead[];
}

export function StatsOverview({ leads }: StatsOverviewProps) {
  const total = leads.length;
  const contacted = leads.filter((l) => l.status === "contacted").length;
  const failed = leads.filter((l) => l.status === "failed").length;

  const stats = [
    {
      name: "Total Leads Found",
      value: total,
      icon: Users,
      color: "text-blue-400",
      bgColor: "bg-blue-500/10",
      borderColor: "border-blue-500/20",
    },
    {
      name: "Successfully Contacted",
      value: contacted,
      icon: CheckCircle2,
      color: "text-emerald-400",
      bgColor: "bg-emerald-500/10",
      borderColor: "border-emerald-500/20",
    },
    {
      name: "Failed to Contact",
      value: failed,
      icon: XCircle,
      color: "text-rose-400",
      bgColor: "bg-rose-500/10",
      borderColor: "border-rose-500/20",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
      {stats.map((stat, i) => (
        <motion.div
          key={stat.name}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: i * 0.1 }}
        >
          <Card className={`glass-card overflow-hidden relative border ${stat.borderColor}`}>
            <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full blur-2xl ${stat.bgColor} opacity-50`} />
            <CardContent className="p-6 relative z-10 flex items-center gap-4">
              <div className={`p-4 rounded-xl ${stat.bgColor} ${stat.color} border ${stat.borderColor} shadow-inner`}>
                <stat.icon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">{stat.name}</p>
                <h3 className="text-3xl font-bold tracking-tight mt-1">{stat.value}</h3>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}
