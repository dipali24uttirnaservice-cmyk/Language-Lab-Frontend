"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Globe,
  ImagePlus,
  Loader2,
  Save,
  Trash2,
  Eye,
  X,
  Sparkles,
  Upload,
  RotateCcw,
  GraduationCap,
  Building2,
} from "lucide-react";
import StatusModal from "@/app/components/molecules/StatusModal";
import { instituteLandingApi } from "@/services/institute/instituteLandingApi";
import { resolveMediaUrl } from "@/utils/media";

const MAX_CAROUSEL_IMAGES = 5;

const DEFAULT_BADGE_TEXT = "An AI Powered Language Lab";
const DEFAULT_CAROUSEL_BADGE = "Featured Institute";
const DEFAULT_DESCRIPTION =
  "Matoshri Institute of Technology, located in Dhanore, Yeola (Nashik district, Maharashtra), is a rural technical school founded in 2009. It is approved by the AICTE and offers diploma and non-AICTE design programs.";
const DEFAULT_CAROUSEL_IMAGES = [
  "/mit/State-Level-Compition-Technofair-1.jpeg",
  "/mit/Traning-And-Placement.jpeg",
  "/mit/computer-1.jpg",
  "/mit/images%20(1).jpeg",
  "/mit/images%20(2).jpeg",
];

const resolveAssetUrl = (path) => {
  if (!path) return "";
  if (path.startsWith("/media/")) return resolveMediaUrl(path);
  return path;
};

export default function InstituteLandingPageEditor() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [instituteDefaults, setInstituteDefaults] = useState({
    institute_name: "",
    logo: "",
  });

  const [form, setForm] = useState({
    title: "",
    description: "",
    carousel_badge: "",
  });

  // Logo state
  const [existingLogoUrl, setExistingLogoUrl] = useState("");
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [removeLogo, setRemoveLogo] = useState(false);

  // Carousel images state
  const [existingImages, setExistingImages] = useState([]);
  const [newImageFiles, setNewImageFiles] = useState([]); // Array<{ file, previewUrl }>

  const [modal, setModal] = useState({
    open: false,
    type: "success",
    title: "",
    message: "",
  });

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewSlide, setPreviewSlide] = useState(0);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        setLoading(true);
        const res = await instituteLandingApi.getLandingPage();
        const data = res?.data?.data || {};
        const lp = data.landing_page || {};

        setInstituteDefaults({
          institute_name: data.institute_name || "",
          logo: data.logo || "",
        });

        setForm({
          title: lp.title || data.institute_name || "",
          description: lp.description || DEFAULT_DESCRIPTION,
          carousel_badge: lp.carousel_badge || DEFAULT_CAROUSEL_BADGE,
        });

        setExistingLogoUrl(lp.logo_url || "");
        setExistingImages(
          Array.isArray(lp.carousel_images) && lp.carousel_images.length > 0
            ? lp.carousel_images
            : DEFAULT_CAROUSEL_IMAGES,
        );
      } catch (err) {
        console.error("Failed to load landing page settings:", err);
        setModal({
          open: true,
          type: "error",
          title: "Load Failed",
          message:
            err?.response?.data?.message ||
            "Could not load landing page settings.",
        });
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, []);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  const handleLogoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (logoPreview) URL.revokeObjectURL(logoPreview);
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
    setRemoveLogo(false);
    e.target.value = "";
  };

  const handleRemoveLogo = () => {
    if (logoPreview) URL.revokeObjectURL(logoPreview);
    setLogoFile(null);
    setLogoPreview("");
    setExistingLogoUrl("");
    setRemoveLogo(true);
  };

  const totalCarouselImages = existingImages.length + newImageFiles.length;

  const handleCarouselSelect = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;

    const remaining = MAX_CAROUSEL_IMAGES - totalCarouselImages;
    if (remaining <= 0) {
      setModal({
        open: true,
        type: "error",
        title: "Image Limit Reached",
        message: `You can upload a maximum of ${MAX_CAROUSEL_IMAGES} showcase carousel images. Remove an existing image first.`,
      });
      return;
    }

    const accepted = files.slice(0, remaining);
    if (files.length > remaining) {
      setModal({
        open: true,
        type: "error",
        title: "Image Limit Reached",
        message: `Only ${remaining} more image(s) can be added (maximum ${MAX_CAROUSEL_IMAGES} showcase carousel images).`,
      });
    }

    const mapped = accepted.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setNewImageFiles((prev) => [...prev, ...mapped]);
  };

  const handleRemoveExistingImage = (idx) => {
    setExistingImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRemoveNewImage = (idx) => {
    setNewImageFiles((prev) => {
      const target = prev[idx];
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const fd = new FormData();
      fd.append("title", form.title);
      fd.append("description", form.description);
      fd.append("carousel_badge", form.carousel_badge);
      fd.append("existing_carousel_images", JSON.stringify(existingImages));
      if (removeLogo) fd.append("remove_logo", "true");
      if (logoFile) fd.append("landingLogo", logoFile);
      newImageFiles.forEach((item) => {
        fd.append("landingImages", item.file);
      });

      const res = await instituteLandingApi.updateLandingPage(fd);
      const saved = res?.data?.data?.landing_page || {};

      // Sync state with persisted backend response
      if (logoPreview) URL.revokeObjectURL(logoPreview);
      setLogoFile(null);
      setLogoPreview("");
      setRemoveLogo(false);
      setExistingLogoUrl(saved.logo_url || "");

      newImageFiles.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      setNewImageFiles([]);
      setExistingImages(
        Array.isArray(saved.carousel_images) ? saved.carousel_images : [],
      );

      setModal({
        open: true,
        type: "success",
        title: "Landing Page Updated",
        message:
          "Your landing page content and images have been saved to the local database.",
      });
    } catch (err) {
      console.error("Failed to save landing page settings:", err);
      setModal({
        open: true,
        type: "error",
        title: "Save Failed",
        message:
          err?.response?.data?.message ||
          "Failed to save landing page settings. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const activeLogoDisplay =
    logoPreview ||
    (existingLogoUrl ? resolveAssetUrl(existingLogoUrl) : "") ||
    instituteDefaults.logo ||
    "/collage-logo.png";

  const previewCarouselImages = [
    ...existingImages.map((p) => resolveAssetUrl(p)),
    ...newImageFiles.map((item) => item.previewUrl),
  ].filter(Boolean);
  const effectivePreviewImages =
    previewCarouselImages.length > 0
      ? previewCarouselImages
      : DEFAULT_CAROUSEL_IMAGES;

  useEffect(() => {
    if (!previewOpen) return;
    setPreviewSlide(0);
    const timer = setInterval(() => {
      setPreviewSlide((prev) => (prev + 1) % effectivePreviewImages.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [previewOpen, effectivePreviewImages.length]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-amber-600" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full mb-2">
            <Globe size={14} />
            Public Landing Page
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Customize Landing Page
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Edit the text, logo, and showcase images displayed on your public
            landing page. All changes are stored in your local database.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold text-sm shadow-sm hover:bg-slate-50 transition"
        >
          <Eye size={16} />
          Preview Landing Page
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Text Content Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Sparkles size={18} className="text-amber-500" />
            Hero Text & Badges
          </h2>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Carousel Corner Badge
            </label>
            <input
              type="text"
              value={form.carousel_badge}
              onChange={(e) =>
                setForm((f) => ({ ...f, carousel_badge: e.target.value }))
              }
              placeholder="Featured Institute"
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
            />
            <p className="text-xs text-slate-400 mt-1">
              Leave blank to show &ldquo;Featured Institute&rdquo;.
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Institute Headline / Title
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) =>
                setForm((f) => ({ ...f, title: e.target.value }))
              }
              placeholder={
                instituteDefaults.institute_name || "Your Institute Name"
              }
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
            />
            <p className="text-xs text-slate-400 mt-1">
              Leave blank to use your institute name (
              {instituteDefaults.institute_name || "default"}).
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Institute Description
            </label>
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              placeholder="Write a short introduction about your institute, location, programs, and language lab..."
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
            />
          </div>
        </div>

        {/* Institute Logo Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
          <h2 className="text-lg font-bold text-slate-900 mb-1">
            Landing Page Logo
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Displayed in the hero section and top navbar. Stored locally on your
            server.
          </p>

          <div className="flex flex-wrap items-center gap-6">
            <div className="h-28 w-28 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden p-2">
              <img
                src={activeLogoDisplay}
                alt="Institute logo preview"
                className="max-h-full max-w-full object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-sm hover:bg-amber-100 transition">
                <Upload size={16} />
                Upload New Logo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoSelect}
                  className="hidden"
                />
              </label>

              {(existingLogoUrl || logoPreview) && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold text-sm hover:bg-slate-50 transition"
                >
                  <RotateCcw size={15} />
                  Reset to Default
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Carousel Images Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Showcase Carousel Images ({totalCarouselImages}/{MAX_CAROUSEL_IMAGES})
              </h2>
              <p className="text-xs text-slate-500">
                Upload up to {MAX_CAROUSEL_IMAGES} campus or event photos for the
                hero image slider. Leave empty to use the default showcase
                images.
              </p>
            </div>

            <label
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm transition shrink-0 ${totalCarouselImages >= MAX_CAROUSEL_IMAGES
                  ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                  : "cursor-pointer bg-slate-900 text-white hover:bg-slate-800"
                }`}
            >
              <ImagePlus size={16} />
              Add Images
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={totalCarouselImages >= MAX_CAROUSEL_IMAGES}
                onChange={handleCarouselSelect}
                className="hidden"
              />
            </label>
          </div>

          {existingImages.length === 0 && newImageFiles.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center text-sm text-slate-500">
              No custom carousel images uploaded yet. Default showcase images
              will be shown on the landing page.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {existingImages.map((imgPath, idx) => (
                <div
                  key={`existing-${idx}-${imgPath}`}
                  className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100"
                >
                  <img
                    src={resolveAssetUrl(imgPath)}
                    alt={`Carousel ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveExistingImage(idx)}
                    title="Remove image"
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-600/90 text-white opacity-90 hover:opacity-100 shadow transition"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}

              {newImageFiles.map((item, idx) => (
                <div
                  key={`new-${idx}`}
                  className="group relative aspect-[4/3] rounded-xl overflow-hidden border-2 border-amber-400 bg-slate-100"
                >
                  <img
                    src={item.previewUrl}
                    alt={`New upload ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-amber-500 text-white text-[10px] font-bold uppercase">
                    New
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveNewImage(idx)}
                    title="Remove image"
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-red-600/90 text-white opacity-90 hover:opacity-100 shadow transition"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Save Bar */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-sm shadow-lg hover:shadow-xl hover:scale-[1.01] disabled:opacity-60 transition"
          >
            {saving ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save size={18} />
                Save Landing Page
              </>
            )}
          </button>
        </div>
      </form>

      <StatusModal
        open={modal.open}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        onClose={() => setModal((m) => ({ ...m, open: false }))}
      />

      {/* Live Landing Page Preview Popup */}
          {previewOpen &&
            typeof document !== "undefined" &&
            createPortal(
              <div
                className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-3 sm:p-6"
                onClick={() => setPreviewOpen(false)}
              >
                <div
                  className="relative w-full max-w-6xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-200"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Popup Top Bar */}
                  <div className="sticky top-0 z-30 flex items-center justify-between px-5 py-3 bg-white/90 backdrop-blur border-b border-slate-200">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                      <Eye size={16} className="text-amber-600" />
                      Landing Page Live Preview
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(false)}
                      aria-label="Close preview"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                    >
                      <X size={16} />
                      Close
                    </button>
                  </div>

                  {/* Simulated Navbar + Hero */}
                  <div className="relative overflow-hidden bg-gradient-to-br from-orange-50 via-white to-red-50 p-4 sm:p-8">
                    {/* Simulated Navbar */}
                    <div className="mx-auto max-w-6xl mb-8 flex h-16 items-center justify-between rounded-2xl border border-slate-200/70 bg-white/80 backdrop-blur px-5 shadow-sm">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={activeLogoDisplay}
                          alt={form.title || instituteDefaults.institute_name || "Logo"}
                          className="h-9 w-9 rounded-lg object-contain"
                        />
                        <span className="text-xl font-extrabold tracking-tight text-slate-900">
                          Uttirna
                          <span className="bg-gradient-to-r from-amber-600 to-orange-500 bg-clip-text text-transparent">
                            DigiLabs
                          </span>
                        </span>
                      </div>
                      <div className="hidden sm:flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-semibold shadow">
                          <GraduationCap size={14} />
                          Student Login
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold shadow">
                          <Building2 size={14} />
                          Institute Login
                        </span>
                      </div>
                    </div>

                    {/* Simulated Hero */}
                    <div className="mx-auto max-w-6xl grid lg:grid-cols-2 gap-8 items-center pb-4">
                      <div className="flex flex-col">
                        <div className="inline-flex w-fit items-center gap-2 bg-white/90 border border-amber-200 text-amber-800 px-4 py-1.5 rounded-full text-xs font-bold shadow-sm">
                          <span className="h-2 w-2 rounded-full bg-amber-500" />
                          {DEFAULT_BADGE_TEXT}
                        </div>

                        <div className="mt-4 h-36 w-36 flex items-center justify-start">
                          <img
                            src={activeLogoDisplay}
                            alt={form.title || instituteDefaults.institute_name || "Institute"}
                            className="max-h-full max-w-full object-contain drop-shadow"
                          />
                        </div>

                        <h2 className="mt-2 text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight text-slate-900">
                          {form.title ||
                            instituteDefaults.institute_name ||
                            "Your Institute Name"}
                        </h2>

                        <p className="mt-3 text-sm sm:text-base text-slate-600 max-w-md leading-relaxed">
                          {form.description || DEFAULT_DESCRIPTION}
                        </p>
                      </div>

                      {/* Simulated Carousel */}
                      <div className="relative h-72 sm:h-96 overflow-hidden rounded-3xl border-2 border-white shadow-xl bg-slate-100">
                        {effectivePreviewImages.map((src, idx) => (
                          <img
                            key={`${idx}-${src}`}
                            src={src}
                            alt={`Slide ${idx + 1}`}
                            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${idx === previewSlide ? "opacity-100" : "opacity-0"
                              }`}
                          />
                        ))}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />
                        <div className="absolute top-4 right-4 inline-flex items-center gap-1.5 bg-white/90 border border-amber-200 text-amber-700 px-3 py-1 rounded-full text-xs font-bold shadow-sm">
                          <Sparkles size={12} />
                          {form.carousel_badge || DEFAULT_CAROUSEL_BADGE}
                        </div>
                        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
                          {effectivePreviewImages.map((_, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setPreviewSlide(idx)}
                              aria-label={`Preview slide ${idx + 1}`}
                              className={`h-1.5 rounded-full transition-all ${idx === previewSlide
                                  ? "w-5 bg-white"
                                  : "w-1.5 bg-white/60"
                                }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
        </div>,
        document.body,
        )}
    </div>
  );
}
