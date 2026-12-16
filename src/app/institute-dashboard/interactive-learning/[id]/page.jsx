"use client";

import React, { useEffect, useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Volume2,
  VolumeX,
  Loader2,
  Award,
  Mic,
} from "lucide-react";

import { courseApi } from "@/services/course/courseApi";
import { topicApi } from "@/services/topic/topicApi";
import { interactiveLearningApi } from "@/services/interactiveLearning/interactiveLearningApi";
import StatusModal from "@/app/components/molecules/StatusModal";

export default function EditInteractiveTaskPage() {
  const router = useRouter();
  const params = useParams();
  const taskId = useMemo(() => {
    if (!params?.id) return "";
    return Array.isArray(params.id) ? params.id[0] || "" : String(params.id);
  }, [params]);

  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [topics, setTopics] = useState([]);
  const [topicsLoading, setTopicsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    course_id: "",
    topic_id: "",
    title: "",
    paragraph: "",
    max_retries: 3,
    target_wpm: 120,
    min_accuracy: 75,
  });

  const [isSpeakingPreview, setIsSpeakingPreview] = useState(false);

  const [statusData, setStatusData] = useState({
    open: false,
    type: "",
    title: "",
    message: "",
    onClose: null,
  });

  useEffect(() => {
    if (!taskId) return;

    const fetchInitial = async () => {
      try {
        setLoading(true);
        setCoursesLoading(true);
        const [taskRes, coursesRes] = await Promise.all([
          interactiveLearningApi.getTaskById(taskId),
          courseApi.getCourses(),
        ]);

        const allCourses = coursesRes?.data?.data?.courses || [];
        setCourses(allCourses.filter((c) => c.is_downloaded));
        setCoursesLoading(false);

        const task = taskRes?.data?.data || taskRes?.data || taskRes;
        if (task) {
          setFormData({
            course_id: task.course_id?._id || task.course_id || "",
            topic_id: task.topic_id?._id || task.topic_id || "",
            title: task.title || "",
            paragraph: task.paragraph || "",
            max_retries: task.max_retries || 3,
            target_wpm: task.target_wpm || 120,
            min_accuracy: task.min_accuracy || 75,
          });
        }
      } catch (err) {
        console.error("Failed to load task for edit:", err);
        setStatusData({
          open: true,
          type: "error",
          title: "Load Error",
          message:
            err?.response?.data?.message ||
            "Could not load interactive task details.",
        });
      } finally {
        setCoursesLoading(false);
        setLoading(false);
      }
    };

    fetchInitial();
  }, [taskId]);

  useEffect(() => {
    if (!formData.course_id) {
      return;
    }

    let cancelled = false;
    topicApi
      .getTopics(formData.course_id)
      .then((res) => {
        if (!cancelled) {
          setTopics(res.data?.data || []);
        }
      })
      .catch((err) => {
        console.error("Fetch topics error:", err);
        if (!cancelled) {
          setTopics([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setTopicsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [formData.course_id]);

  const handleCourseChange = (courseId) => {
    setTopicsLoading(Boolean(courseId));
    if (!courseId) setTopics([]);
    setFormData((prev) => ({
      ...prev,
      course_id: courseId,
      topic_id: "",
    }));
  };

  const handleTogglePreviewTTS = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    if (isSpeakingPreview) {
      window.speechSynthesis.cancel();
      setIsSpeakingPreview(false);
      return;
    }

    if (!formData.paragraph || !formData.paragraph.trim()) return;

    const utterance = new SpeechSynthesisUtterance(formData.paragraph);
    utterance.rate = 0.95;
    utterance.lang = "en-IN";

    utterance.onend = () => setIsSpeakingPreview(false);
    utterance.onerror = () => setIsSpeakingPreview(false);

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setIsSpeakingPreview(true);
  };

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const wordCount = useMemo(() => {
    if (!formData.paragraph) return 0;
    return formData.paragraph.trim().split(/\s+/).filter(Boolean).length;
  }, [formData.paragraph]);

  const estimatedReadingTime = useMemo(() => {
    if (wordCount === 0) return 0;
    const wpm = formData.target_wpm || 120;
    return Math.ceil((wordCount / wpm) * 60);
  }, [wordCount, formData.target_wpm]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      setStatusData({
        open: true,
        type: "error",
        title: "Title Required",
        message: "Please enter a title for the reading task.",
      });
      return;
    }

    if (!formData.course_id) {
      setStatusData({
        open: true,
        type: "error",
        title: "Course Required",
        message: "Please select a course for this task.",
      });
      return;
    }

    if (!formData.topic_id) {
      setStatusData({
        open: true,
        type: "error",
        title: "Topic Required",
        message: "Please select a topic for this task.",
      });
      return;
    }

    if (!formData.paragraph.trim()) {
      setStatusData({
        open: true,
        type: "error",
        title: "Paragraph Required",
        message: "Please provide the target paragraph text for students to read.",
      });
      return;
    }

    if (wordCount > 100) {
      setStatusData({
        open: true,
        type: "error",
        title: "Paragraph Word Limit Exceeded",
        message: `The paragraph cannot exceed 100 words. It currently contains ${wordCount} words. Please shorten it by ${wordCount - 100} word(s) before saving.`,
      });
      return;
    }

    try {
      setSubmitting(true);
      await interactiveLearningApi.updateTask(taskId, formData);

      setStatusData({
        open: true,
        type: "success",
        title: "Task Updated",
        message: "Interactive reading task updated successfully.",
        onClose: () => {
          router.push("/institute-dashboard/interactive-learning");
        },
      });
    } catch (error) {
      console.error("Update task error:", error);
      setStatusData({
        open: true,
        type: "error",
        title: "Update Failed",
        message:
          error?.response?.data?.message ||
          "Failed to update interactive task. Please verify your connection.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50/50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 p-6 space-y-6 w-full">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => router.push("/institute-dashboard/interactive-learning")}
          className="p-3 rounded-2xl bg-white border border-slate-200 hover:bg-orange-50/50 text-slate-600 transition-colors shadow-sm cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 text-orange-500" />
        </button>
        <div>
          <span className="text-xs font-bold tracking-wider text-orange-600 bg-orange-50 px-3 py-1 rounded-full uppercase border border-orange-200">
            Interactive Learning Management
          </span>
          <h1 className="text-2xl font-black text-slate-900 mt-1">
            Update Reading Task
          </h1>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="w-full bg-white/95 backdrop-blur-md p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6"
      >
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-xl font-black text-slate-900">Task Information</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Update the reading passage, retry limits, target WPM, and passing accuracy.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-orange-100">
              <BookOpen className="w-4 h-4 text-orange-600" />
              <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                1. Curriculum & Task Details
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Task Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Passage 1: Professional Self-Introduction"
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
                className="w-full px-4 py-3 bg-white border border-orange-300 rounded-xl text-sm font-medium text-slate-800 hover:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-200 focus:border-orange-500 transition-all placeholder:text-slate-400"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Course *
                </label>
                <select
                  required
                  value={formData.course_id}
                  onChange={(e) => handleCourseChange(e.target.value)}
                  disabled={coursesLoading}
                  className="w-full px-4 py-3 bg-white border border-orange-300 rounded-xl text-sm font-medium text-slate-800 hover:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-200 focus:border-orange-500 transition-all cursor-pointer disabled:opacity-50"
                >
                  <option value="">Select Course</option>
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.course_name || c.title || c.name || "Course"}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Topic *
                </label>
                <select
                  required
                  value={formData.topic_id}
                  onChange={(e) =>
                    setFormData({ ...formData, topic_id: e.target.value })
                  }
                  disabled={!formData.course_id || topicsLoading}
                  className="w-full px-4 py-3 bg-white border border-orange-300 rounded-xl text-sm font-medium text-slate-800 hover:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-200 focus:border-orange-500 transition-all cursor-pointer disabled:opacity-50"
                >
                  <option value="">
                    {topicsLoading
                      ? "Loading topics..."
                      : !formData.course_id
                      ? "Choose Course First"
                      : "Select Topic"}
                  </option>
                  {topics.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-orange-100">
              <div className="flex items-center gap-2">
                <Mic className="w-4 h-4 text-orange-600" />
                <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                  2. Target Reading Passage
                </span>
                <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                  Max 100 words
                </span>
              </div>

              <button
                type="button"
                onClick={handleTogglePreviewTTS}
                disabled={!formData.paragraph.trim()}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 px-3 py-1.5 rounded-xl border border-orange-200 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isSpeakingPreview ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5" /> Stop Voice
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" /> Listen Reference (TTS)
                  </>
                )}
              </button>
            </div>

            <div>
              <textarea
                required
                rows={6}
                placeholder="Enter or paste the paragraph text that the student will read aloud (maximum 100 words)..."
                value={formData.paragraph}
                onChange={(e) =>
                  setFormData({ ...formData, paragraph: e.target.value })
                }
                className={`w-full px-4 py-3 bg-white border rounded-2xl text-sm font-medium text-slate-800 focus:outline-none transition-all leading-relaxed resize-none font-serif ${
                  wordCount > 100
                    ? "border-rose-400 focus:ring-2 focus:ring-rose-400/20 focus:border-rose-500 bg-rose-50/20"
                    : "border-orange-300 hover:border-orange-400 focus:ring-2 focus:ring-orange-200 focus:border-orange-500"
                }`}
              />

              <div className="flex flex-wrap items-center justify-between text-xs mt-2 px-1 gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    Word Count:{" "}
                    <strong
                      className={`font-black ${
                        wordCount > 100
                          ? "text-rose-600"
                          : wordCount > 85
                          ? "text-amber-600"
                          : "text-slate-800"
                      }`}
                    >
                      {wordCount} / 100 words
                    </strong>
                  </span>
                  {wordCount > 100 && (
                    <span className="text-[11px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                      Exceeds limit by {wordCount - 100} word
                      {wordCount - 100 > 1 ? "s" : ""}
                    </span>
                  )}
                </div>

                <span className="inline-flex items-center gap-1 text-slate-400">
                  Est. Reading Time:{" "}
                  <strong className="text-slate-700 font-bold">
                    ~{estimatedReadingTime} seconds
                  </strong>{" "}
                  (@ {formData.target_wpm || 120} WPM)
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-orange-100">
              <Award className="w-4 h-4 text-orange-600" />
              <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                3. Evaluation & Retry Rules
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Allowed Retries *
                </label>
                <select
                  value={formData.max_retries}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      max_retries: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-black text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 cursor-pointer"
                >
                  <option value={1}>1 Attempt (No Retries)</option>
                  <option value={2}>2 Attempts (1 Retry)</option>
                  <option value={3}>3 Attempts (2 Retries)</option>
                  <option value={4}>4 Attempts (3 Retries)</option>
                  <option value={5}>5 Attempts (4 Retries)</option>
                </select>
                <p className="text-[11px] text-slate-400">
                  Select between 1 to 5 allowed student attempts before submission.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Target WPM (Speed)
                </label>
                <input
                  type="number"
                  min={60}
                  max={250}
                  value={formData.target_wpm}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      target_wpm: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-black text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
                <p className="text-[11px] text-slate-400">
                  Expected natural reading pace (standard: 100 - 140 WPM).
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Passing Accuracy %
                </label>
                <input
                  type="number"
                  min={40}
                  max={100}
                  value={formData.min_accuracy}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      min_accuracy: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-black text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
                <p className="text-[11px] text-slate-400">
                  Minimum pronunciation match score required to pass.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-6 border-t border-slate-100">
            <button
              type="button"
              onClick={() => router.push("/institute-dashboard/interactive-learning")}
              className="px-5 py-2.5 rounded-xl border border-orange-300 text-orange-700 bg-white font-bold text-sm hover:bg-orange-50 active:scale-95 transition-all cursor-pointer"
            >
              Cancel
            </button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={submitting || wordCount > 100}
              className="px-6 py-2.5 rounded-xl bg-orange-500 text-white font-black text-sm shadow-lg shadow-orange-500/25 border-b-2 border-orange-700 disabled:opacity-60 disabled:pointer-events-none active:scale-95 flex items-center gap-2 transition-all cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting
                ? "Updating..."
                : wordCount > 100
                ? "Word Limit Exceeded (Max 100)"
                : "Update Task"}
            </motion.button>
          </div>
        </form>
      </motion.div>

      <StatusModal
        open={statusData.open}
        type={statusData.type}
        title={statusData.title}
        message={statusData.message}
        onClose={() => {
          const cb = statusData.onClose;
          setStatusData({ open: false, type: "", title: "", message: "", onClose: null });
          if (cb) cb();
        }}
      />
    </div>
  );
}
