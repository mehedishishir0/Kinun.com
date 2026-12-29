"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Image from "next/image";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  FolderTree,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { ApiError, apiRequest } from "@/lib/api";
import type {
  AdminCategory,
  SpecAttributeDef,
  SpecAttributeType,
  VariantAttributeDef,
} from "@/types/admin";

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

const SPEC_TYPE_OPTIONS: { value: SpecAttributeType; label: string }[] = [
  { value: "select", label: "Dropdown (Select)" },
  { value: "text", label: "Text Input" },
  { value: "number", label: "Number Input" },
  { value: "date", label: "Date Picker" },
];

interface DraftVariantField {
  id: string;
  key: string;
  label: string;
  presets: string[];
  presetInput: string;
  allowCustom: boolean;
}

interface DraftSpecField {
  id: string;
  key: string;
  label: string;
  type: SpecAttributeType;
  placeholder: string;
  options: string[];
  optionInput: string;
}

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function toCamelKey(label: string): string {
  const parts = label
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "";
  return parts
    .map((word, idx) =>
      idx === 0
        ? word.toLowerCase()
        : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    )
    .join("");
}

function toDraftVariants(items: VariantAttributeDef[]): DraftVariantField[] {
  return items.map((item) => ({
    id: makeLocalId("var"),
    key: item.key,
    label: item.label,
    presets: [...(item.presets ?? [])],
    presetInput: "",
    allowCustom: Boolean(item.allowCustom),
  }));
}

function toDraftSpecs(items: SpecAttributeDef[]): DraftSpecField[] {
  return items.map((item) => ({
    id: makeLocalId("spec"),
    key: item.key,
    label: item.label,
    type: item.type,
    placeholder: item.placeholder ?? "",
    options: [...(item.options ?? [])],
    optionInput: "",
  }));
}

export function AdminCategoriesClient() {
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "HIDDEN">(
    "ALL"
  );

  // Create / Edit Builder State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AdminCategory | null>(
    null
  );
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [pendingImagePreview, setPendingImagePreview] = useState<string | null>(
    null
  );
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [variantFields, setVariantFields] = useState<DraftVariantField[]>([]);
  const [specFields, setSpecFields] = useState<DraftSpecField[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isRemovingImage, setIsRemovingImage] = useState(false);

  // Row Actions
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminCategory | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Toast
  const [toast, setToast] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const notify = useCallback((tone: "success" | "error", message: string) => {
    setToast({ tone, message });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadCategories = useCallback(async () => {
    try {
      const data = await apiRequest<{ categories: AdminCategory[] }>(
        "/admin/categories",
        { method: "GET" }
      );
      return { categories: data.categories, error: null as string | null };
    } catch (error) {
      return {
        categories: [] as AdminCategory[],
        error:
          error instanceof ApiError
            ? error.message
            : "Could not load categories.",
      };
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const result = await loadCategories();
      if (!active) return;
      setCategories(result.categories);
      setLoadError(result.error);
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [loadCategories]);

  useEffect(() => {
    return () => {
      if (pendingImagePreview) {
        URL.revokeObjectURL(pendingImagePreview);
      }
    };
  }, [pendingImagePreview]);

  const handleRetry = async () => {
    setIsLoading(true);
    setLoadError(null);
    const result = await loadCategories();
    setCategories(result.categories);
    setLoadError(result.error);
    setIsLoading(false);
  };

  const resetForm = () => {
    if (pendingImagePreview) {
      URL.revokeObjectURL(pendingImagePreview);
    }
    setEditingCategory(null);
    setName("");
    setParentId("");
    setSortOrder("0");
    setIsActive(true);
    setPendingImageFile(null);
    setPendingImagePreview(null);
    setExistingImageUrl(null);
    setVariantFields([]);
    setSpecFields([]);
  };

  const openCreateForm = () => {
    resetForm();
    setSortOrder(String(categories.length + 1));
    setIsFormOpen(true);
  };

  const openEditForm = (category: AdminCategory) => {
    if (pendingImagePreview) {
      URL.revokeObjectURL(pendingImagePreview);
    }
    setEditingCategory(category);
    setName(category.name);
    setParentId(category.parentId ?? "");
    setSortOrder(String(category.sortOrder));
    setIsActive(category.isActive);
    setPendingImageFile(null);
    setPendingImagePreview(null);
    setExistingImageUrl(category.imageUrl);
    setVariantFields(toDraftVariants(category.variantAttributes));
    setSpecFields(toDraftSpecs(category.specAttributes));
    setIsFormOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleImagePick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("error", "Please select a valid image file.");
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      notify("error", "Image size must be 5 MB or less.");
      return;
    }
    if (pendingImagePreview) {
      URL.revokeObjectURL(pendingImagePreview);
    }
    setPendingImageFile(file);
    setPendingImagePreview(URL.createObjectURL(file));
  };

  const handleRemoveImage = async () => {
    if (pendingImagePreview || pendingImageFile) {
      if (pendingImagePreview) URL.revokeObjectURL(pendingImagePreview);
      setPendingImageFile(null);
      setPendingImagePreview(null);
      return;
    }

    if (!editingCategory?.imageUrl) return;
    setIsRemovingImage(true);
    try {
      const data = await apiRequest<{ category: AdminCategory }>(
        `/admin/categories/${editingCategory.id}/image`,
        { method: "DELETE" }
      );
      setExistingImageUrl(null);
      setEditingCategory(data.category);
      setCategories((prev) =>
        prev.map((c) => (c.id === data.category.id ? data.category : c))
      );
      notify("success", "Category image removed.");
    } catch (error) {
      notify(
        "error",
        error instanceof ApiError
          ? error.message
          : "Could not remove category image."
      );
    } finally {
      setIsRemovingImage(false);
    }
  };

  // Variant field helpers
  const addVariantField = () => {
    setVariantFields((prev) => [
      ...prev,
      {
        id: makeLocalId("var"),
        key: "",
        label: "",
        presets: [],
        presetInput: "",
        allowCustom: true,
      },
    ]);
  };

  const addVariantPreset = (fieldId: string) => {
    setVariantFields((prev) =>
      prev.map((field) => {
        if (field.id !== fieldId) return field;
        const raw = field.presetInput.trim();
        if (!raw || field.presets.includes(raw)) {
          return { ...field, presetInput: "" };
        }
        return {
          ...field,
          presets: [...field.presets, raw],
          presetInput: "",
        };
      })
    );
  };

  // Spec field helpers
  const addSpecField = () => {
    setSpecFields((prev) => [
      ...prev,
      {
        id: makeLocalId("spec"),
        key: "",
        label: "",
        type: "select",
        placeholder: "",
        options: [],
        optionInput: "",
      },
    ]);
  };

  const addSpecOption = (fieldId: string) => {
    setSpecFields((prev) =>
      prev.map((field) => {
        if (field.id !== fieldId) return field;
        const raw = field.optionInput.trim();
        if (!raw || field.options.includes(raw)) {
          return { ...field, optionInput: "" };
        }
        return {
          ...field,
          options: [...field.options, raw],
          optionInput: "",
        };
      })
    );
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      notify("error", "Category name must be at least 2 characters.");
      return;
    }

    const builtVariants: VariantAttributeDef[] = [];
    for (const field of variantFields) {
      const label = field.label.trim();
      if (!label) {
        notify("error", "Enter a label for every variant field.");
        return;
      }
      builtVariants.push({
        key: field.key.trim() || label,
        label,
        presets: field.presets,
        allowCustom: field.allowCustom,
      });
    }

    const builtSpecs: SpecAttributeDef[] = [];
    for (const field of specFields) {
      const label = field.label.trim();
      if (!label) {
        notify("error", "Enter a label for every specification field.");
        return;
      }
      if (field.type === "select" && field.options.length === 0) {
        notify("error", `Add at least one option for "${label}".`);
        return;
      }
      builtSpecs.push({
        key: field.key.trim() || toCamelKey(label) || label.toLowerCase(),
        label,
        type: field.type,
        placeholder:
          field.type !== "select"
            ? field.placeholder.trim() || undefined
            : undefined,
        options: field.type === "select" ? field.options : undefined,
      });
    }

    const parsedOrder = Number.parseInt(sortOrder, 10);
    const payload = {
      name: trimmedName,
      parentId: parentId || null,
      sortOrder: Number.isFinite(parsedOrder) && parsedOrder >= 0 ? parsedOrder : 0,
      isActive,
      variantAttributes: builtVariants,
      specAttributes: builtSpecs,
    };

    setIsSaving(true);
    try {
      let savedCategory: AdminCategory;

      if (editingCategory) {
        const data = await apiRequest<{ category: AdminCategory }>(
          `/admin/categories/${editingCategory.id}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );
        savedCategory = data.category;
      } else {
        const data = await apiRequest<{ category: AdminCategory }>(
          "/admin/categories",
          {
            method: "POST",
            body: JSON.stringify(payload),
          }
        );
        savedCategory = data.category;
      }

      if (pendingImageFile) {
        try {
          const body = new FormData();
          body.append("file", pendingImageFile);
          const imgRes = await apiRequest<{ category: AdminCategory }>(
            `/admin/categories/${savedCategory.id}/image`,
            { method: "POST", body }
          );
          savedCategory = imgRes.category;
        } catch (imgError) {
          notify(
            "error",
            imgError instanceof ApiError
              ? `Category saved, but image upload failed: ${imgError.message}`
              : "Category saved, but image upload failed."
          );
        }
      }

      const refreshed = await loadCategories();
      if (!refreshed.error) {
        setCategories(refreshed.categories);
      } else {
        setCategories((prev) =>
          editingCategory
            ? prev.map((c) => (c.id === savedCategory.id ? savedCategory : c))
            : [savedCategory, ...prev]
        );
      }

      notify(
        "success",
        editingCategory
          ? "Category updated successfully."
          : "Category created successfully."
      );
      resetForm();
      setIsFormOpen(false);
    } catch (error) {
      notify(
        "error",
        error instanceof ApiError
          ? error.message
          : "Could not save category."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (category: AdminCategory) => {
    setTogglingId(category.id);
    try {
      const data = await apiRequest<{ category: AdminCategory }>(
        `/admin/categories/${category.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ isActive: !category.isActive }),
        }
      );
      setCategories((prev) =>
        prev.map((c) => (c.id === category.id ? data.category : c))
      );
      notify(
        "success",
        data.category.isActive
          ? `"${data.category.name}" is now active.`
          : `"${data.category.name}" is now hidden.`
      );
    } catch (error) {
      notify(
        "error",
        error instanceof ApiError
          ? error.message
          : "Could not update category status."
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await apiRequest<{ message: string }>(
        `/admin/categories/${deleteTarget.id}`,
        { method: "DELETE" }
      );
      setCategories((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      if (editingCategory?.id === deleteTarget.id) {
        resetForm();
        setIsFormOpen(false);
      }
      notify("success", `"${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
    } catch (error) {
      notify(
        "error",
        error instanceof ApiError
          ? error.message
          : "Could not delete category."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const parentOptions = useMemo(
    () =>
      categories.filter((cat) =>
        editingCategory ? cat.id !== editingCategory.id : true
      ),
    [categories, editingCategory]
  );

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter((cat) => {
      if (statusFilter === "ACTIVE" && !cat.isActive) return false;
      if (statusFilter === "HIDDEN" && cat.isActive) return false;
      if (!q) return true;
      return (
        cat.name.toLowerCase().includes(q) ||
        cat.slug.toLowerCase().includes(q) ||
        (cat.parent?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [categories, search, statusFilter]);

  const activeCount = categories.filter((c) => c.isActive).length;
  const hiddenCount = categories.length - activeCount;
  const displayedImage = pendingImagePreview ?? existingImageUrl;

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-primary sm:text-[28px]">
            Categories
          </h1>
          <p className="text-[13px] text-on-surface-muted">
            Create categories and build dynamic variant and specification fields
            for sellers.
          </p>
        </div>

        {!isFormOpen && (
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-4 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Category</span>
          </button>
        )}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="border border-border bg-surface p-4 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Total Categories
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-primary tabular-nums">
            {categories.length}
          </p>
        </div>
        <div className="border border-border bg-surface p-4 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Active on Seller &amp; Storefront
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-success-text tabular-nums">
            {activeCount}
          </p>
        </div>
        <div className="border border-border bg-surface p-4 shadow-card">
          <p className="text-[12px] font-medium text-on-surface-muted">
            Hidden
          </p>
          <p className="mt-1 text-[22px] font-semibold leading-7 text-on-surface-muted tabular-nums">
            {hiddenCount}
          </p>
        </div>
      </div>

      {/* Dynamic Category Form Builder */}
      {isFormOpen && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="flex flex-col gap-5 border border-border bg-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-[16px] font-semibold text-primary">
              {editingCategory
                ? `Edit Category: ${editingCategory.name}`
                : "New Dynamic Category"}
            </h2>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                resetForm();
                setIsFormOpen(false);
              }}
              aria-label="Close form"
              className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface hover:border-primary disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* 1. Basic Info & Image */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[140px_minmax(0,1fr)]">
            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-medium text-primary">
                Image
              </span>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleImagePick}
                className="sr-only"
              />
              <div className="relative flex aspect-square w-full max-w-[140px] items-center justify-center overflow-hidden border border-dashed border-border-strong bg-surface-subtle">
                {displayedImage ? (
                  <>
                    <Image
                      src={displayedImage}
                      alt={name || "Category image"}
                      fill
                      unoptimized
                      sizes="140px"
                      className="object-cover"
                    />
                    <button
                      type="button"
                      disabled={isRemovingImage}
                      onClick={() => void handleRemoveImage()}
                      aria-label="Remove image"
                      className="absolute right-1 top-1 flex h-6 w-6 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface hover:text-error"
                    >
                      {isRemovingImage ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <X className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1.5 text-on-surface-muted transition-colors hover:text-primary"
                  >
                    <ImagePlus className="h-5 w-5" strokeWidth={1.75} />
                    <span className="text-[11px] font-semibold">Upload</span>
                  </button>
                )}
              </div>
              {displayedImage && (
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="max-w-[140px] cursor-pointer border border-border-strong bg-surface py-1.5 text-[11px] font-semibold text-primary hover:border-primary"
                >
                  Change Image
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label
                  htmlFor="cat-name"
                  className="text-[13px] font-medium text-primary"
                >
                  Category Name
                </label>
                <input
                  id="cat-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Cars, Shoes & Footwear, Fashion · T-Shirt"
                  className="h-10 border border-border-strong bg-surface px-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="cat-parent"
                  className="text-[13px] font-medium text-primary"
                >
                  Parent Category (Optional)
                </label>
                <div className="relative">
                  <select
                    id="cat-parent"
                    value={parentId}
                    onChange={(e) => setParentId(e.target.value)}
                    className="h-10 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3 pr-8 text-[13px] text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option value="">None (Top-level)</option>
                    {parentOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="cat-order"
                    className="text-[13px] font-medium text-primary"
                  >
                    Sort Order
                  </label>
                  <input
                    id="cat-order"
                    type="number"
                    min={0}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="h-10 border border-border-strong bg-surface px-3 text-[13px] tabular-nums focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-medium text-primary">
                    Status
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isActive}
                    onClick={() => setIsActive((prev) => !prev)}
                    className={`flex h-10 cursor-pointer items-center justify-center border px-3 text-[12px] font-semibold transition-colors ${
                      isActive
                        ? "border-success/30 bg-success-container text-success-text"
                        : "border-border-strong bg-surface-subtle text-on-surface-muted"
                    }`}
                  >
                    {isActive ? "Active" : "Hidden"}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Dynamic Variant Fields Builder */}
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-primary">
                  Variant Fields
                </h3>
                <p className="text-[12px] text-on-surface-muted">
                  Options that create different price/stock rows (e.g. Color,
                  Size, RAM/Storage, Trim).
                </p>
              </div>
              <button
                type="button"
                onClick={addVariantField}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-3 text-[12px] font-semibold text-primary hover:border-primary"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Variant Field</span>
              </button>
            </div>

            {variantFields.length === 0 ? (
              <p className="border border-dashed border-border bg-surface-subtle/50 px-4 py-3 text-[12px] text-on-surface-muted">
                No variant fields yet. Click &ldquo;Add Variant Field&rdquo; to
                add options like Color, Size, or Storage.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {variantFields.map((field) => (
                  <div
                    key={field.id}
                    className="flex flex-col gap-3 border border-border bg-surface-subtle/35 p-4"
                  >
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div className="flex min-w-[200px] flex-1 flex-col gap-1.5">
                        <label className="text-[12px] font-medium text-primary">
                          Field Label
                        </label>
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) =>
                            setVariantFields((prev) =>
                              prev.map((item) =>
                                item.id === field.id
                                  ? { ...item, label: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder="e.g. Color, Size, Trim"
                          className="h-9 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={field.allowCustom}
                          onClick={() =>
                            setVariantFields((prev) =>
                              prev.map((item) =>
                                item.id === field.id
                                  ? { ...item, allowCustom: !item.allowCustom }
                                  : item
                              )
                            )
                          }
                          className="inline-flex h-9 cursor-pointer items-center gap-2 border border-border-strong bg-surface px-3 text-[12px] font-medium text-primary hover:border-primary"
                        >
                          <span
                            className={`h-2.5 w-2.5 border ${
                              field.allowCustom
                                ? "border-primary bg-primary"
                                : "border-border-strong bg-surface"
                            }`}
                          />
                          <span>Allow Custom Value</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setVariantFields((prev) =>
                              prev.filter((item) => item.id !== field.id)
                            )
                          }
                          aria-label="Remove variant field"
                          className="flex h-9 w-9 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-error/40 hover:text-error"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="text-[12px] font-medium text-primary">
                        Preset Options
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {field.presets.map((preset) => (
                          <span
                            key={preset}
                            className="inline-flex items-center gap-1.5 border border-primary bg-primary px-2.5 py-1 text-[12px] font-semibold text-on-primary"
                          >
                            <span>{preset}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setVariantFields((prev) =>
                                  prev.map((item) =>
                                    item.id === field.id
                                      ? {
                                          ...item,
                                          presets: item.presets.filter(
                                            (p) => p !== preset
                                          ),
                                        }
                                      : item
                                  )
                                )
                              }
                              aria-label={`Remove ${preset}`}
                              className="cursor-pointer opacity-80 hover:opacity-100"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}

                        <div className="inline-flex h-8 items-center border border-border-strong bg-surface">
                          <input
                            type="text"
                            value={field.presetInput}
                            onChange={(e) =>
                              setVariantFields((prev) =>
                                prev.map((item) =>
                                  item.id === field.id
                                    ? { ...item, presetInput: e.target.value }
                                    : item
                                )
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addVariantPreset(field.id);
                              }
                            }}
                            placeholder="Add option..."
                            className="h-full w-32 bg-transparent px-2.5 text-[12px] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => addVariantPreset(field.id)}
                            aria-label="Add preset option"
                            className="flex h-full w-8 cursor-pointer items-center justify-center border-l border-border bg-surface-subtle text-primary hover:bg-primary hover:text-on-primary"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Dynamic Specification Fields Builder */}
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-primary">
                  Specification Fields
                </h3>
                <p className="text-[12px] text-on-surface-muted">
                  Product details rendered dynamically in Seller Add Product
                  form (e.g. Fuel Type, Fabric, Warranty).
                </p>
              </div>
              <button
                type="button"
                onClick={addSpecField}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-border-strong bg-surface px-3 text-[12px] font-semibold text-primary hover:border-primary"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Spec Field</span>
              </button>
            </div>

            {specFields.length === 0 ? (
              <p className="border border-dashed border-border bg-surface-subtle/50 px-4 py-3 text-[12px] text-on-surface-muted">
                No specification fields yet. Click &ldquo;Add Spec Field&rdquo;
                to add dropdown, text, number, or date fields.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {specFields.map((field) => (
                  <div
                    key={field.id}
                    className="flex flex-col gap-3 border border-border bg-surface-subtle/35 p-4"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-end">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[12px] font-medium text-primary">
                          Field Label
                        </label>
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) =>
                            setSpecFields((prev) =>
                              prev.map((item) =>
                                item.id === field.id
                                  ? { ...item, label: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder="e.g. Fuel Type, Engine, Fabric"
                          className="h-9 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-[12px] font-medium text-primary">
                          Input Type
                        </label>
                        <div className="relative">
                          <select
                            value={field.type}
                            onChange={(e) =>
                              setSpecFields((prev) =>
                                prev.map((item) =>
                                  item.id === field.id
                                    ? {
                                        ...item,
                                        type: e.target
                                          .value as SpecAttributeType,
                                      }
                                    : item
                                )
                              )
                            }
                            className="h-9 w-full cursor-pointer appearance-none border border-border-strong bg-surface pl-3 pr-8 text-[13px] focus:border-primary focus:outline-none"
                          >
                            {SPEC_TYPE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-on-surface-muted"
                            aria-hidden="true"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setSpecFields((prev) =>
                            prev.filter((item) => item.id !== field.id)
                          )
                        }
                        aria-label="Remove specification field"
                        className="flex h-9 w-9 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-error/40 hover:text-error"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    {field.type === "select" ? (
                      <div className="flex flex-col gap-2">
                        <span className="text-[12px] font-medium text-primary">
                          Dropdown Options
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {field.options.map((opt) => (
                            <span
                              key={opt}
                              className="inline-flex items-center gap-1.5 border border-border-strong bg-surface px-2.5 py-1 text-[12px] font-medium text-primary"
                            >
                              <span>{opt}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setSpecFields((prev) =>
                                    prev.map((item) =>
                                      item.id === field.id
                                        ? {
                                            ...item,
                                            options: item.options.filter(
                                              (o) => o !== opt
                                            ),
                                          }
                                        : item
                                    )
                                  )
                                }
                                aria-label={`Remove ${opt}`}
                                className="cursor-pointer text-on-surface-muted hover:text-error"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}

                          <div className="inline-flex h-8 items-center border border-border-strong bg-surface">
                            <input
                              type="text"
                              value={field.optionInput}
                              onChange={(e) =>
                                setSpecFields((prev) =>
                                  prev.map((item) =>
                                    item.id === field.id
                                      ? { ...item, optionInput: e.target.value }
                                      : item
                                  )
                                )
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  addSpecOption(field.id);
                                }
                              }}
                              placeholder="Add option..."
                              className="h-full w-32 bg-transparent px-2.5 text-[12px] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => addSpecOption(field.id)}
                              aria-label="Add dropdown option"
                              className="flex h-full w-8 cursor-pointer items-center justify-center border-l border-border bg-surface-subtle text-primary hover:bg-primary hover:text-on-primary"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5 sm:max-w-[360px]">
                        <label className="text-[12px] font-medium text-primary">
                          Placeholder (Optional)
                        </label>
                        <input
                          type="text"
                          value={field.placeholder}
                          onChange={(e) =>
                            setSpecFields((prev) =>
                              prev.map((item) =>
                                item.id === field.id
                                  ? { ...item, placeholder: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder={
                            field.type === "number"
                              ? "e.g. 1500"
                              : field.type === "date"
                                ? "Select a date"
                                : "e.g. 1500cc"
                          }
                          className="h-9 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 border-t border-border pt-4">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-primary px-5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isSaving
                  ? "Saving..."
                  : editingCategory
                    ? "Save Changes"
                    : "Create Category"}
              </span>
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                resetForm();
                setIsFormOpen(false);
              }}
              className="inline-flex h-10 cursor-pointer items-center border border-border-strong bg-surface px-4 text-[13px] font-medium text-on-surface-muted hover:border-primary hover:text-primary disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-surface p-4 shadow-card">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search categories..."
            className="h-10 w-full border border-border-strong bg-surface pl-9 pr-3 text-[13px] text-on-surface focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {(["ALL", "ACTIVE", "HIDDEN"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`h-9 cursor-pointer border px-3 text-[12px] font-semibold transition-colors ${
                statusFilter === tab
                  ? "border-primary bg-primary text-on-primary"
                  : "border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary"
              }`}
            >
              {tab === "ALL" ? "All" : tab === "ACTIVE" ? "Active" : "Hidden"}
            </button>
          ))}
        </div>
      </div>

      {/* Category List */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-36 animate-pulse border border-border bg-surface shadow-card"
            />
          ))}
        </div>
      ) : loadError ? (
        <div className="flex flex-col items-start gap-3 border border-error/30 bg-error-container p-5 text-error-text">
          <div className="flex items-center gap-2 text-[13px] font-semibold">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleRetry()}
            className="inline-flex h-9 cursor-pointer items-center border border-error/40 bg-surface px-4 text-[12px] font-semibold text-primary hover:border-primary"
          >
            Retry
          </button>
        </div>
      ) : filteredCategories.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 border border-border bg-surface px-6 py-12 text-center shadow-card">
          <FolderTree
            className="h-8 w-8 text-on-surface-muted"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <p className="text-[14px] font-semibold text-primary">
            {categories.length === 0
              ? "No categories yet"
              : "No categories match your filter"}
          </p>
          <p className="max-w-md text-[13px] text-on-surface-muted">
            {categories.length === 0
              ? "Create your first dynamic category to let sellers add products with custom fields."
              : "Try clearing the search or switching the status tab."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filteredCategories.map((cat) => (
            <article
              key={cat.id}
              className="flex flex-col gap-4 border border-border bg-surface p-5 shadow-card"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3.5">
                  <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-subtle text-on-surface-muted">
                    {cat.imageUrl ? (
                      <Image
                        src={cat.imageUrl}
                        alt={cat.name}
                        fill
                        unoptimized
                        sizes="56px"
                        className="object-cover"
                      />
                    ) : (
                      <FolderTree
                        className="h-5 w-5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-[15px] font-semibold text-primary">
                        {cat.name}
                      </h3>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-semibold leading-[14px] ${
                          cat.isActive
                            ? "bg-success-container text-success-text"
                            : "bg-surface-subtle text-on-surface-muted"
                        }`}
                      >
                        {cat.isActive ? "Active" : "Hidden"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-on-surface-muted">
                      <span>Slug: {cat.slug}</span>
                      {cat.parent && <span>Parent: {cat.parent.name}</span>}
                      <span className="tabular-nums">Order: {cat.sortOrder}</span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={togglingId === cat.id}
                    onClick={() => void handleToggleActive(cat)}
                    title={cat.isActive ? "Hide category" : "Activate category"}
                    aria-label={
                      cat.isActive ? "Hide category" : "Activate category"
                    }
                    className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-primary hover:text-primary disabled:opacity-50"
                  >
                    {togglingId === cat.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : cat.isActive ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditForm(cat)}
                    title="Edit category"
                    aria-label="Edit category"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-primary hover:border-primary"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(cat)}
                    title="Delete category"
                    aria-label="Delete category"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border bg-surface text-on-surface-muted hover:border-error/40 hover:text-error"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Schema Preview */}
              <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Variant Fields ({cat.variantAttributes.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {cat.variantAttributes.length === 0 ? (
                      <span className="text-[12px] text-on-surface-muted">
                        None
                      </span>
                    ) : (
                      cat.variantAttributes.map((v) => (
                        <span
                          key={v.key}
                          className="border border-border bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-primary"
                        >
                          {v.label} ({v.presets.length})
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                    Spec Fields ({cat.specAttributes.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {cat.specAttributes.length === 0 ? (
                      <span className="text-[12px] text-on-surface-muted">
                        None
                      </span>
                    ) : (
                      cat.specAttributes.map((s) => (
                        <span
                          key={s.key}
                          className="border border-accent/40 bg-accent-container px-2 py-0.5 text-[11px] font-medium text-on-accent-container"
                        >
                          {s.label} · {s.type}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-primary/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm category deletion"
        >
          <div className="flex w-full max-w-[420px] flex-col gap-4 border border-border bg-surface p-6 shadow-card-hover">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-error-text">
                Delete Category
              </h2>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                aria-label="Close"
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-border text-on-surface hover:border-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[13px] leading-5 text-on-surface-muted">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-primary">
                {deleteTarget.name}
              </span>
              ? This cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="h-9 cursor-pointer border border-border-strong bg-surface px-4 text-[13px] font-medium text-primary hover:border-primary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 bg-error px-4 text-[13px] font-semibold text-on-primary hover:opacity-90 disabled:opacity-60"
              >
                {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isDeleting ? "Deleting..." : "Delete"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 left-4 right-4 z-50 flex items-center justify-between gap-3 border px-4 py-3 text-[13px] font-medium shadow-card-hover sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm ${
            toast.tone === "success"
              ? "border-success/20 bg-success-container text-success-text"
              : "border-error/20 bg-error-container text-error-text"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {toast.tone === "success" ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="cursor-pointer opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
