"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Cookies from "js-cookie";
import {
  ArrowLeft,
  Loader2,
  Users,
  AlertCircle,
  BookOpen,
  Building2,
  GraduationCap,
  Check,
  Sparkles,
} from "lucide-react";

import { facultyApi } from "@/services/faculty/facultyApi";
import { courseApi } from "@/services/course/courseApi";
import { studentApi } from "@/services/student/studentApi";
import { studentLearningAccessApi } from "@/services/studentLearningAccess/studentLearningAccessApi";

const isBatchSelectedInScope = (assignedList, dept, batchNum) => {
  if (!Array.isArray(assignedList)) return false;
  return assignedList.some((item) => {
    if (typeof item === "object" && item !== null) {
      const itemDept = item.department || item.segment;
      const itemBatch = item.batch ?? item.year;
      if (itemDept) {
        return (
          String(itemDept).toLowerCase() === String(dept).toLowerCase() &&
          Number(itemBatch) === Number(batchNum)
        );
      }
      return Number(itemBatch) === Number(batchNum);
    }
    return Number(item) === Number(batchNum);
  });
};

function AssignTeacherBatchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTeacherId = searchParams.get("id") || "";

  useEffect(() => {
    const role = Cookies.get("role");
    if (role === "faculty") {
      router.replace("/institute-dashboard");
    }
  }, [router]);

  const [teachers, setTeachers] = useState([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState(initialTeacherId);
  const [rawCourses, setRawCourses] = useState([]);
  const [availableCourses, setAvailableCourses] = useState([]);
  const [rawStudents, setRawStudents] = useState([]);
  const [availableDepartments, setAvailableDepartments] = useState([]);
  const [departmentBatches, setDepartmentBatches] = useState({});

  const [assignData, setAssignData] = useState({
    assigned_courses: [],
    assigned_departments: [],
    assigned_batches: [],
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setLoading(true);
        setError("");

        const [teachersRes, coursesRes, accessRes, studentRes] =
          await Promise.allSettled([
            facultyApi.getTeachers(),
            courseApi.getCourses(),
            studentLearningAccessApi.getDepartments(),
            studentApi.getStudents(),
          ]);

        let loadedTeachers = [];
        if (
          teachersRes.status === "fulfilled" &&
          Array.isArray(teachersRes.value?.data?.data)
        ) {
          loadedTeachers = teachersRes.value.data.data;
          setTeachers(loadedTeachers);
        }

        if (coursesRes.status === "fulfilled") {
          const allCourses = coursesRes.value?.data?.data?.courses || [];
          const downloaded = allCourses.filter((c) => c.is_downloaded);
          const activeCourses = downloaded.length > 0 ? downloaded : allCourses;
          setRawCourses(activeCourses);
          setAvailableCourses(activeCourses.map((c) => c.course_name));
        }

        const deptNames = new Set();
        const map = {};

        if (accessRes.status === "fulfilled") {
          const deptList =
            accessRes.value?.data?.data?.departments ??
            accessRes.value?.data?.departments ??
            accessRes.value?.data?.data ??
            [];
          if (Array.isArray(deptList)) {
            deptList.forEach((dept) => {
              const name = dept?.name || dept?._id;
              if (name && typeof name === "string") {
                deptNames.add(name);
                map[name] = (dept.batches || []).map((b) => ({
                  batch: Number(b.year),
                  studentCount: b.studentCount,
                }));
              }
            });
          }
        }

        if (studentRes.status === "fulfilled") {
          const students =
            studentRes.value?.data?.data?.students ??
            studentRes.value?.data?.students ??
            [];
          setRawStudents(students);
          students.forEach((s) => {
            if (s.segment && typeof s.segment === "string") {
              deptNames.add(s.segment);
            }
            const yr = Number(s.year);
            if (!isNaN(yr) && yr > 0 && s.segment) {
              if (!map[s.segment]) map[s.segment] = [];
              const existing = map[s.segment].find((b) => b.batch === yr);
              if (existing) {
                existing.studentCount = (existing.studentCount || 0) + 1;
              } else {
                map[s.segment].push({ batch: yr, studentCount: 1 });
              }
            }
          });
        }

        setDepartmentBatches(map);
        setAvailableDepartments(Array.from(deptNames));

        if (initialTeacherId && loadedTeachers.length > 0) {
          const target = loadedTeachers.find((t) => t._id === initialTeacherId);
          if (target) {
            setSelectedTeacherId(target._id);
            setAssignData({
              assigned_courses: target.assigned_courses || [],
              assigned_departments: target.assigned_departments || [],
              assigned_batches: target.assigned_batches || [],
            });
          }
        }
      } catch (err) {
        console.error("Error loading faculty assignment data:", err);
        setError("Failed to load faculty assignment details.");
      } finally {
        setLoading(false);
      }
    };

    fetchInitialData();
  }, [initialTeacherId]);

  const selectedTeacher = useMemo(
    () => teachers.find((t) => t._id === selectedTeacherId) || null,
    [teachers, selectedTeacherId]
  );

  const handleTeacherChange = (teacherId) => {
    setError("");
    setSelectedTeacherId(teacherId);
    const target = teachers.find((t) => t._id === teacherId);
    if (target) {
      setAssignData({
        assigned_courses: target.assigned_courses || [],
        assigned_departments: target.assigned_departments || [],
        assigned_batches: target.assigned_batches || [],
      });
    } else {
      setAssignData({
        assigned_courses: [],
        assigned_departments: [],
        assigned_batches: [],
      });
    }
  };

  const courseLinkedDepartments = useMemo(() => {
    if (!assignData.assigned_courses.length || !rawStudents.length) {
      return [];
    }
    const selectedCourseIdentifiers = new Set(
      assignData.assigned_courses.map((c) => c.toString().toLowerCase().trim())
    );

    rawCourses.forEach((rc) => {
      const cName = (rc.course_name || "").toLowerCase().trim();
      const cCode = (rc.course_code || "").toLowerCase().trim();
      if (
        selectedCourseIdentifiers.has(cName) ||
        selectedCourseIdentifiers.has(cCode)
      ) {
        if (rc._id) {
          selectedCourseIdentifiers.add(rc._id.toString().toLowerCase().trim());
        }
      }
    });

    const matched = new Set();
    rawStudents.forEach((student) => {
      const studentCourses = student.purchased_courses || [];
      const hasCourse = studentCourses.some((c) => {
        const id = (c?._id || c || "").toString().toLowerCase().trim();
        const name = (c?.course_name || c?.course_code || "")
          .toString()
          .toLowerCase()
          .trim();
        const resolvedCourse = rawCourses.find(
          (rc) => rc._id?.toString().toLowerCase().trim() === id
        );
        const resolvedName = (resolvedCourse?.course_name || "")
          .toLowerCase()
          .trim();

        return (
          selectedCourseIdentifiers.has(id) ||
          (name && selectedCourseIdentifiers.has(name)) ||
          (resolvedName && selectedCourseIdentifiers.has(resolvedName))
        );
      });
      if (hasCourse && student.segment) {
        matched.add(student.segment);
      }
    });

    return [...matched];
  }, [assignData.assigned_courses, rawStudents, rawCourses]);

  const displayDepartments = useMemo(() => {
    if (courseLinkedDepartments.length > 0) {
      const remaining = availableDepartments.filter(
        (d) => !courseLinkedDepartments.includes(d)
      );
      return [...courseLinkedDepartments, ...remaining];
    }
    return availableDepartments;
  }, [courseLinkedDepartments, availableDepartments]);

  const activeBatches = useMemo(() => {
    if (assignData.assigned_departments.length === 0) {
      return [];
    }

    const list = [];
    assignData.assigned_departments.forEach((deptName) => {
      const deptBatchList = departmentBatches[deptName] || [];
      const seenBatches = new Set();

      deptBatchList.forEach(({ batch, studentCount }) => {
        const bNum = Number(batch);
        if (!isNaN(bNum) && bNum > 0 && !seenBatches.has(bNum)) {
          seenBatches.add(bNum);
          list.push({
            id: `${deptName}__${bNum}`,
            department: deptName,
            batch: bNum,
            studentCount: studentCount || 0,
            label: `Batch ${bNum} (${deptName})`,
          });
        }
      });
    });

    return list.sort((a, b) => {
      if (a.department === b.department) {
        return a.batch - b.batch;
      }
      return a.department.localeCompare(b.department);
    });
  }, [assignData.assigned_departments, departmentBatches]);

  const toggleCourse = (course) => {
    setError("");
    setAssignData((prev) => {
      const exists = prev.assigned_courses.includes(course);
      return {
        ...prev,
        assigned_courses: exists
          ? prev.assigned_courses.filter((c) => c !== course)
          : [...prev.assigned_courses, course],
      };
    });
  };

  const toggleDepartment = (dept) => {
    setError("");
    setAssignData((prev) => {
      const exists = prev.assigned_departments.includes(dept);
      const nextDepartments = exists
        ? prev.assigned_departments.filter((d) => d !== dept)
        : [...prev.assigned_departments, dept];

      const nextBatches = exists
        ? prev.assigned_batches.filter((b) => {
            if (typeof b === "object" && b !== null) {
              const d = b.department || b.segment;
              return d !== dept;
            }
            return true;
          })
        : prev.assigned_batches;

      return {
        ...prev,
        assigned_departments: nextDepartments,
        assigned_batches: nextBatches,
      };
    });
  };

  const toggleBatch = (batchItem) => {
    setError("");
    setAssignData((prev) => {
      const targetDept = batchItem.department;
      const targetBatch = Number(batchItem.batch);

      const exists = isBatchSelectedInScope(
        prev.assigned_batches,
        targetDept,
        targetBatch
      );

      const nextBatches = exists
        ? prev.assigned_batches.filter((item) => {
            if (typeof item === "object" && item !== null) {
              const d = item.department || item.segment;
              const b = item.batch ?? item.year;
              return !(
                String(d).toLowerCase() === String(targetDept).toLowerCase() &&
                Number(b) === targetBatch
              );
            }
            return Number(item) !== targetBatch;
          })
        : [
            ...prev.assigned_batches,
            { department: targetDept, batch: targetBatch },
          ];

      return {
        ...prev,
        assigned_batches: nextBatches,
      };
    });
  };

  const handleSelectAllBatches = () => {
    setError("");
    setAssignData((prev) => ({
      ...prev,
      assigned_batches: activeBatches.map((b) => ({
        department: b.department,
        batch: b.batch,
      })),
    }));
  };

  const handleClearBatches = () => {
    setError("");
    setAssignData((prev) => ({
      ...prev,
      assigned_batches: [],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!selectedTeacherId) {
      setError("Please select a faculty member.");
      return;
    }

    try {
      setSaving(true);
      await facultyApi.updateTeacher(selectedTeacherId, {
        assigned_courses: assignData.assigned_courses,
        assigned_departments: assignData.assigned_departments,
        assigned_batches: assignData.assigned_batches,
      });

      router.push("/institute-dashboard/teachers");
    } catch (err) {
      console.error("Failed to assign batches:", err);
      setError(
        err?.response?.data?.message || "Failed to update faculty assignment."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50/50 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 p-4 md:p-6">
      <div className="w-full max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => router.push("/institute-dashboard/teachers")}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Faculty
          </button>
        </div>

        <div className="w-full rounded-3xl bg-white shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden">
          <div className="flex items-center gap-3 px-8 py-6 border-b border-slate-100 bg-slate-50/50">
            <div className="w-12 h-12 rounded-2xl bg-indigo-100 flex items-center justify-center shadow-inner">
              <Users className="w-6 h-6 text-indigo-600" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                Assign Faculty Batches & Scope
              </h1>
              <p className="text-sm text-slate-500">
                Configure assigned courses, departments, and batches for{" "}
                {selectedTeacher ? (
                  <strong className="text-slate-700">
                    {selectedTeacher.full_name}
                  </strong>
                ) : (
                  "a faculty member"
                )}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
                <p className="text-sm font-medium text-red-600">{error}</p>
              </div>
            )}

            {/* Faculty Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Faculty Member *
              </label>
              <select
                value={selectedTeacherId}
                onChange={(e) => handleTeacherChange(e.target.value)}
                disabled={saving}
                className="w-full max-w-md px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                <option value="">Select a faculty member...</option>
                {teachers.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.full_name} ({t.email})
                  </option>
                ))}
              </select>
            </div>

            {/* Step 1: Courses */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-100 text-orange-700 text-xs font-black">
                    1
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                    <BookOpen size={16} className="text-orange-600" />
                    <span>Step 1: Select Course(s)</span>
                  </h3>
                </div>
                {availableCourses.length > 0 && (
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setAssignData((prev) => ({
                          ...prev,
                          assigned_courses: [...availableCourses],
                        }))
                      }
                      disabled={saving}
                      className="text-orange-600 hover:text-orange-800 font-bold cursor-pointer"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAssignData((prev) => ({
                          ...prev,
                          assigned_courses: [],
                        }))
                      }
                      disabled={saving}
                      className="text-slate-400 hover:text-slate-600 font-medium cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {availableCourses.length === 0 ? (
                <p className="text-xs text-slate-400">No courses available.</p>
              ) : (
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {availableCourses.map((course) => {
                    const isSelected =
                      assignData.assigned_courses.includes(course);
                    return (
                      <button
                        key={course}
                        type="button"
                        onClick={() => toggleCourse(course)}
                        disabled={saving}
                        className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          isSelected
                            ? "bg-orange-600 text-white shadow-md shadow-orange-600/25 ring-2 ring-orange-400/50"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200/60"
                        }`}
                      >
                        <span>{course}</span>
                        {isSelected && <Check size={14} className="stroke-[3]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 2: Departments */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 text-xs font-black">
                    2
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                    <Building2 size={16} className="text-indigo-600" />
                    <span>Step 2: Select Department(s)</span>
                  </h3>
                </div>
                {displayDepartments.length > 0 && (
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setAssignData((prev) => ({
                          ...prev,
                          assigned_departments: [...displayDepartments],
                        }))
                      }
                      disabled={saving}
                      className="text-indigo-600 hover:text-indigo-800 font-bold cursor-pointer"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAssignData((prev) => ({
                          ...prev,
                          assigned_departments: [],
                          assigned_batches: [],
                        }))
                      }
                      disabled={saving}
                      className="text-slate-400 hover:text-slate-600 font-medium cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {displayDepartments.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No departments found for this institute.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {displayDepartments.map((dept) => {
                    const isSelected =
                      assignData.assigned_departments.includes(dept);
                    const isLinked = courseLinkedDepartments.includes(dept);
                    return (
                      <button
                        key={dept}
                        type="button"
                        onClick={() => toggleDepartment(dept)}
                        disabled={saving}
                        className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                          isSelected
                            ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25 ring-2 ring-indigo-400/50"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200/60"
                        }`}
                      >
                        {isLinked && !isSelected && (
                          <Sparkles size={12} className="text-indigo-500" />
                        )}
                        <span>{dept}</span>
                        {isSelected && <Check size={14} className="stroke-[3]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 3: Batches */}
            <div
              className={`space-y-3 pt-3 border-t border-slate-100 transition-opacity duration-300 ${
                assignData.assigned_departments.length > 0
                  ? "opacity-100"
                  : "opacity-40 pointer-events-none"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-xs font-black">
                    3
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                    <GraduationCap size={16} className="text-emerald-600" />
                    <span>Step 3: Select Batch(es)</span>
                  </h3>
                </div>
                {assignData.assigned_departments.length > 0 &&
                  activeBatches.length > 0 && (
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={handleSelectAllBatches}
                        disabled={saving}
                        className="text-emerald-600 hover:text-emerald-800 font-bold cursor-pointer"
                      >
                        Select All
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={handleClearBatches}
                        disabled={
                          saving || assignData.assigned_batches.length === 0
                        }
                        className="text-slate-400 hover:text-slate-600 font-medium cursor-pointer disabled:opacity-50"
                      >
                        Clear
                      </button>
                    </div>
                  )}
              </div>

              {assignData.assigned_departments.length === 0 ? (
                <div className="p-3 bg-indigo-50/60 border border-indigo-200/60 rounded-xl text-xs text-indigo-800 font-medium">
                  👈 Please select at least one department in Step 2 first.
                </div>
              ) : activeBatches.length === 0 ? (
                <div className="p-4 bg-amber-50/80 border border-amber-200/80 rounded-2xl text-xs text-amber-800 font-semibold">
                  No batches found for the selected department(s).
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 pt-1">
                  {activeBatches.map((item) => {
                    const isSelected = isBatchSelectedInScope(
                      assignData.assigned_batches,
                      item.department,
                      item.batch
                    );
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleBatch(item)}
                        disabled={saving}
                        className={`px-4 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/25 ring-2 ring-emerald-400/50"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200/60"
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className={
                              isSelected ? "text-white" : "text-slate-800"
                            }
                          >
                            Batch {item.batch}
                          </span>
                          <span
                            className={`text-[11px] font-semibold ${
                              isSelected
                                ? "text-emerald-100"
                                : "text-slate-500"
                            }`}
                          >
                            ({item.department})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {item.studentCount != null && (
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                                isSelected
                                  ? "bg-emerald-700 text-emerald-100"
                                  : "bg-slate-200 text-slate-600"
                              }`}
                            >
                              {item.studentCount} student
                              {item.studentCount === 1 ? "" : "s"}
                            </span>
                          )}
                          {isSelected && (
                            <Check size={14} className="stroke-[3]" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <div className="text-xs text-slate-500 font-medium">
                Selected{" "}
                <strong className="text-slate-800">
                  {assignData.assigned_courses.length}
                </strong>{" "}
                course(s),{" "}
                <strong className="text-slate-800">
                  {assignData.assigned_departments.length}
                </strong>{" "}
                department(s), and{" "}
                <strong className="text-slate-800">
                  {assignData.assigned_batches.length}
                </strong>{" "}
                batch(es).
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => router.push("/institute-dashboard/teachers")}
                  disabled={saving}
                  className="px-6 py-2.5 rounded-2xl border border-slate-200 bg-white text-slate-700 font-bold text-sm hover:bg-slate-50 transition-all disabled:opacity-60 shadow-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!selectedTeacherId || saving}
                  className="px-8 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold text-sm shadow-lg shadow-indigo-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Users className="w-4 h-4" />
                      Save Assignment
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function AssignTeacherBatchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50/50 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      }
    >
      <AssignTeacherBatchContent />
    </Suspense>
  );
}
