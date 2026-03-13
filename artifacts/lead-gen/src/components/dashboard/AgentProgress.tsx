import { useEffect } from "react";
import { useGetAgentStatus, getGetLeadsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent } from "@/components/ui/card";
import { Bot, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface AgentProgressProps {
  jobId: string;
  onComplete: () => void;
}

export function AgentProgress({ jobId, onComplete }: AgentProgressProps) {
  const queryClient = useQueryClient();
  const { data: status } = useGetAgentStatus(jobId, {
    query: {
      enabled: !!jobId,
      refetchInterval: (query) => {
        const currentStatus = query.state.data?.status;
        return currentStatus === "running" ? 3000 : false;
      },
    },
  });

  useEffect(() => {
    if (status?.status === "completed" || status?.status === "failed") {
      // Invalidate leads query to refresh the table
      queryClient.invalidateQueries({ queryKey: getGetLeadsQueryKey() });
      
      // Delay dismissing the progress card to let the user read completion message
      const timer = setTimeout(() => {
        onComplete();
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [status?.status, queryClient, onComplete]);

  if (!status) return null;

  const percentage = status.total && status.total > 0
    ? Math.round(((status.progress || 0) / status.total) * 100)
    : 0;

  const isRunning = status.status === "running";
  const isFailed = status.status === "failed";
  const isCompleted = status.status === "completed";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, height: 0, y: -20 }}
        animate={{ opacity: 1, height: "auto", y: 0 }}
        exit={{ opacity: 0, height: 0, y: -20 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="mb-8 overflow-hidden"
      >
        <Card className="glass-panel border-primary/20 shadow-primary/5">
          <CardContent className="p-6">
            <div className="flex items-center gap-4 mb-4">
              <div className={`p-3 rounded-xl flex-shrink-0 ${
                isRunning ? 'bg-primary/20 text-primary animate-pulse' : 
                isCompleted ? 'bg-emerald-500/20 text-emerald-400' : 
                'bg-rose-500/20 text-rose-400'
              }`}>
                {isRunning ? <Bot className="w-6 h-6" /> : 
                 isCompleted ? <CheckCircle2 className="w-6 h-6" /> : 
                 <AlertCircle className="w-6 h-6" />}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-semibold text-lg flex items-center gap-2">
                    {isRunning && "Agent is working..."}
                    {isCompleted && "Agent completed successfully!"}
                    {isFailed && "Agent failed"}
                    {isRunning && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                  </h3>
                  <span className="text-sm font-mono font-medium text-muted-foreground">
                    {percentage}%
                  </span>
                </div>
                <p className="text-sm text-muted-foreground truncate" title={status.message}>
                  {status.message || "Initializing..."}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Progress 
                value={percentage} 
                className="h-2 bg-secondary" 
                // Using standard shadcn progress structure, typically colors are based on standard classes
              />
              <div className="flex justify-between text-xs text-muted-foreground font-medium">
                <span>{status.progress || 0} tasks processed</span>
                <span>{status.total || 0} total tasks</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </AnimatePresence>
  );
}
