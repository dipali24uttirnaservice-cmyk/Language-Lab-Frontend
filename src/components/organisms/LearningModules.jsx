"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { courseApi } from "@/services/course/courseApi";
import { studentTaskApi } from "@/services/task/studentTaskApi";
import { studentPracticalApi } from "@/services/practical-Manual/studentPracticalApi";
import { interactiveLearningApi } from "@/services/interactiveLearning/interactiveLearningApi";
import {
  Video,
  Headphones,
  FileText,
  ClipboardCheck,
  BookOpen,
  FileSpreadsheet,
  ListTodo,
  ChevronRight,
  AudioWaveform,
} from "lucide-react";

export default function LearningModules({ courseId, courseName }) {
  const router = useRouter();
  const [moduleCounts, setModuleCounts] = useState({});
  const [countsLoading, setCountsLoading] = useState(true);

  useEffect(() => {
    if (!courseId) return;
    const fetchCounts = async () => {
      try {
        const res = await courseApi.getModuleCount(courseId);
        // API → { success: true, data: { module_counts: { video, audio, text, vocabulary, exercise } } }
        const counts = res.data?.data?.module_counts || {};
        console.log(
          `[ModuleCount] GET /module/course/${courseId}/count ->`,
          counts,
        );
        // Merge instead of replacing — the Task/Practical Manual effect
        // below sets its own counts independently (and can resolve first),
        // so overwriting the whole object here was wiping those two out
        // whenever this fetch finished last, leaving their badges blank.
        setModuleCounts((prev) => ({ ...prev, ...counts }));
      } catch (err) {
        // A 401 here means the session was invalidated (e.g. the same
        // account logged in from another device) — the global axios
        // interceptor already surfaces that via the "Session Expired"
        // popup, so logging it again here would just be noise.
        if (err?.response?.status !== 401) {
          console.error("[ModuleCount] Failed:", err?.response?.status);
        }
      } finally {
        setCountsLoading(false);
      }
    };
    fetchCounts();
  }, [courseId]);

  // Tasks and Practical Manuals aren't ModuleType documents, so they're not
  // part of getModuleCount — fetch their counts for this course separately.
  useEffect(() => {
    if (!courseId) return;
    studentTaskApi
      .getMine({ courseId })
      .then((res) => {
        const count = res.data?.data?.tasks?.length || 0;
        setModuleCounts((prev) => ({ ...prev, task: count }));
      })
      .catch((err) => {
        if (err?.response?.status !== 401) {
          console.error("[TaskCount] Failed:", err?.response?.status);
        }
      });

    studentPracticalApi
      .getMine({ courseId })
      .then((res) => {
        const count = res.data?.data?.practicals?.length || 0;
        setModuleCounts((prev) => ({ ...prev, practical_manual: count }));
      })
      .catch((err) => {
        if (err?.response?.status !== 401) {
          console.error("[PracticalCount] Failed:", err?.response?.status);
        }
      });

    interactiveLearningApi
      .getStudentTasks(courseId)
      .then((res) => {
        const count = res.data?.data?.tasks?.length || 0;
        setModuleCounts((prev) => ({ ...prev, interactive_learning: count }));
      })
      .catch((err) => {
        if (err?.response?.status !== 401) {
          console.error(
            "[InteractiveLearningCount] Failed:",
            err?.response?.status,
          );
        }
      });
  }, [courseId]);

  const modules = [
    {
      title: "Video",
      type: "video",
      icon: Video,
      color: "from-blue-500 to-indigo-600",
      shadowColor: "rgba(59, 130, 246, 0.25)",
      description: "Watch interactive video lessons",
    },
    {
      title: "Audio",
      type: "audio",
      icon: Headphones,
      color: "from-green-500 to-emerald-600",
      shadowColor: "rgba(16, 185, 129, 0.25)",
      description: "Improve listening skills",
    },
    {
      title: "Text",
      type: "text",
      icon: FileText,
      color: "from-orange-500 to-amber-600",
      shadowColor: "rgba(249, 115, 22, 0.25)",
      description: "Read learning materials",
    },
    {
      title: "Exercise",
      type: "exercise",
      icon: ClipboardCheck,
      color: "from-purple-500 to-violet-600",
      shadowColor: "rgba(139, 92, 246, 0.25)",
      description: "Practice exercises",
    },
    {
      title: "Vocabulary",
      type: "vocabulary",
      icon: BookOpen,
      color: "from-pink-500 to-rose-600",
      shadowColor: "rgba(236, 72, 153, 0.25)",
      description: "Learn new words",
    },
    {
      title: "Practical Manual",
      type: "practical_manual", // Match this key with your backend API response
      icon: FileSpreadsheet,
      color: "from-cyan-500 to-teal-600",
      shadowColor: "rgba(6, 182, 212, 0.25)",
      description: "Access hands-on lab guides",
    },
    {
      title: "Task",
      type: "task",
      icon: ListTodo,
      color: "from-fuchsia-500 to-purple-600",
      shadowColor: "rgba(217, 70, 239, 0.25)",
      description: "Assignments from your institute",
    },
    {
      title: "Interactive Learning",
      type: "interactive_learning",
      icon: AudioWaveform,
      color: "from-cyan-500 to-blue-600",
      shadowColor: "rgba(6, 182, 212, 0.25)",
      description: "Interactive learning activities",
    },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-slate-50 via-indigo-50/20 to-slate-50 text-slate-800 font-sans antialiased">
      {/* Decorative Background Accent */}
      <div
        className="absolute bottom-[-10%] right-[-10%] w-[700px] h-[700px] rounded-full pointer-events-none"
        style={{
          background:
            "radial-gradient(circle, rgba(129, 140, 248, 0.12) 0%, transparent 70%)",
        }}
      />

      <div className="max-w-7xl mx-auto px-6 py-12 relative z-10 space-y-12">
        {/* CARDS GRID SYSTEM */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={{
            hidden: { opacity: 0 },
            visible: {
              opacity: 1,
              transition: { staggerChildren: 0.08 },
            },
          }}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-6"
        >
          {modules.map((module) => {
            const Icon = module.icon;

            return (
              <motion.div
                key={module.type}
                variants={{
                  hidden: { opacity: 0, y: 30 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    transition: { type: "spring", stiffness: 100 },
                  },
                }}
                whileHover={{
                  y: -10,
                  scale: 1.03,
                  boxShadow: `0 20px 30px -10px ${module.shadowColor}, 0 1px 3px 0 rgba(0,0,0,0.05)`,
                }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  // Every module type — including Task and Practical Manual —
                  // goes through Topic selection first, same as Video/Audio/
                  // Text/Exercise/Vocabulary. Topic → SubTopic then special-
                  // cases Task/Practical Manual to skip the SubTopic layer
                  // (neither one has subtopics).
                  const params = new URLSearchParams();
                  if (courseId) params.set("courseId", courseId);
                  if (courseName) params.set("courseName", courseName);
                  params.set("type", module.type);
                  router.push(`/dashboard/topics?${params.toString()}`);
                }}
                className="cursor-pointer rounded-3xl bg-white p-6 border border-slate-200/80 shadow-lg shadow-slate-100 transition-all group flex flex-col justify-between min-h-[250px]"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div
                      className={`h-14 w-14 rounded-2xl bg-gradient-to-br ${module.color} text-white flex items-center justify-center shadow-md transform group-hover:rotate-6 transition-transform duration-300`}
                    >
                      <Icon size={24} />
                    </div>
                    {/* Module count badge */}
                    {countsLoading ? (
                      <div className="h-6 w-16 rounded-full bg-slate-100 animate-pulse" />
                    ) : moduleCounts[module.type] !== undefined ? (
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-bold bg-gradient-to-br ${module.color} text-white shadow-sm`}
                      >
                        {moduleCounts[module.type]}
                      </span>
                    ) : null}
                  </div>

                  <h3 className="mt-6 text-lg font-black tracking-tight text-slate-800 group-hover:text-slate-900 transition-colors">
                    {module.title}
                  </h3>

                  <p className="mt-2 text-xs font-medium text-slate-500 leading-relaxed">
                    {module.description}
                  </p>
                </div>

                <div className="mt-6 flex justify-end">
                  <div
                    className={`h-8 w-8 rounded-full bg-slate-50 group-hover:bg-gradient-to-br ${module.color} flex items-center justify-center text-slate-400 group-hover:text-white border border-slate-100 transition-all duration-300 shadow-sm`}
                  >
                    <ChevronRight
                      size={16}
                      className="group-hover:translate-x-0.5 transition-transform"
                    />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </div>
  );
}
