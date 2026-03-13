import { useState } from "react";
import { useGetLeads, useStartAgent, exportLeads } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Bot, Sparkles, Download, ArrowRight, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";

import { StatsOverview } from "../components/dashboard/StatsOverview";
import { LeadsTable } from "../components/dashboard/LeadsTable";
import { AgentProgress } from "../components/dashboard/AgentProgress";

export default function Dashboard() {
  const { toast } = useToast();
  const [prompt, setPrompt] = useState("");
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const { data: leads = [], isLoading: isLoadingLeads } = useGetLeads({
    query: {
      refetchOnWindowFocus: false,
    },
  });

  const { mutate: startAgent, isPending: isStarting } = useStartAgent({
    mutation: {
      onSuccess: (data) => {
        setActiveJobId(data.jobId);
        toast({
          title: "Agent Started",
          description: "The AI agent is now searching and contacting leads.",
        });
      },
      onError: (error) => {
        toast({
          title: "Failed to start agent",
          description: error.message || "An unexpected error occurred.",
          variant: "destructive",
        });
      },
    },
  });

  const handleStartAgent = () => {
    if (!prompt.trim()) {
      toast({
        title: "Prompt required",
        description: "Please enter a prompt to tell the agent what to find.",
        variant: "destructive",
      });
      return;
    }
    startAgent({ data: { prompt } });
  };

  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      const csvData = await exportLeads();
      const blob = new Blob([csvData], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `leads_export_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast({
        title: "Export successful",
        description: "Your CSV file has been downloaded.",
      });
    } catch (err) {
      toast({
        title: "Export failed",
        description: "Could not download the leads CSV.",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="min-h-screen relative pb-20">
      {/* Background elements */}
      <img
        src={`${import.meta.env.BASE_URL}images/bg-glow.png`}
        alt="Background Glow"
        className="absolute top-0 left-0 w-full h-[800px] object-cover opacity-[0.15] mix-blend-screen pointer-events-none mask-image-b"
      />
      
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 relative z-10">
        
        {/* Header */}
        <motion.header 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col md:flex-row justify-between items-start md:items-center mb-12 gap-4"
        >
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-xl bg-primary/20 text-primary border border-primary/30 shadow-[0_0_15px_rgba(59,130,246,0.3)]">
                <Bot className="w-6 h-6" />
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-glow">AutoLead.ai</h1>
            </div>
            <p className="text-muted-foreground">
              Automate your outbound by finding businesses on Maps and contacting them instantly.
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="px-4 py-2 rounded-full border border-white/10 bg-white/5 backdrop-blur-md flex items-center gap-2 text-sm font-medium">
              <Activity className="w-4 h-4 text-emerald-400" />
              System Operational
            </div>
          </div>
        </motion.header>

        {/* Action Area */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mb-12"
        >
          <Card className="glass-panel border-white/10 shadow-2xl relative overflow-hidden group">
            {/* Subtle glow effect behind the card */}
            <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
            
            <CardContent className="p-6 md:p-8">
              <div className="flex flex-col md:flex-row gap-6">
                <div className="flex-1">
                  <label htmlFor="prompt" className="flex items-center gap-2 text-sm font-semibold mb-3 text-foreground/90">
                    <Sparkles className="w-4 h-4 text-primary" />
                    Agent Instruction
                  </label>
                  <Textarea
                    id="prompt"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g. Find highly-rated Italian restaurants in Mumbai and contact them about our new POS software upgrade..."
                    className="min-h-[120px] bg-black/40 border-white/10 focus:border-primary/50 focus:ring-primary/20 resize-none text-base p-4"
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <Button 
                    onClick={handleStartAgent}
                    disabled={isStarting || !!activeJobId}
                    size="lg"
                    className="h-14 px-8 w-full md:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-[0_0_20px_rgba(79,70,229,0.4)] hover:shadow-[0_0_30px_rgba(79,70,229,0.6)] transition-all duration-300 font-semibold text-base rounded-xl disabled:opacity-50"
                  >
                    {isStarting || !!activeJobId ? "Running Agent..." : "Start Lead Gen"}
                    {!(isStarting || !!activeJobId) && <ArrowRight className="w-5 h-5 ml-2" />}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Progress Tracker */}
        {activeJobId && (
          <AgentProgress 
            jobId={activeJobId} 
            onComplete={() => setActiveJobId(null)} 
          />
        )}

        {/* Main Content */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold tracking-tight">Campaign Overview</h2>
            <Button 
              variant="outline" 
              onClick={handleExportCSV}
              disabled={isExporting || leads.length === 0}
              className="bg-white/5 border-white/10 hover:bg-white/10 text-foreground"
            >
              <Download className="w-4 h-4 mr-2" />
              {isExporting ? "Exporting..." : "Export CSV"}
            </Button>
          </div>

          <StatsOverview leads={leads} />
          <LeadsTable leads={leads} isLoading={isLoadingLeads} />
        </motion.div>

      </div>
    </div>
  );
}
