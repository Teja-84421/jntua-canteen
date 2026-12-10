import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, Pencil, Plus, Power, Search, Utensils } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { FoodImage } from "../../components/FoodImage";
import { VegMark } from "../../components/FoodCard";
import { Button } from "../../components/ui/Button";
import { SelectInput, TextArea, TextInput } from "../../components/ui/Field";
import { EmptyState, ErrorState, InlineError, PageLoader } from "../../components/ui/Feedback";
import { Badge, PageHeader, Table, Td, Th } from "../../components/ui/Layout";
import { Modal } from "../../components/ui/Modal";
import { Pagination } from "../../components/ui/Pagination";
import { useToast } from "../../contexts/ToastContext";
import { useAsync } from "../../hooks/useAsync";
import { useDebounce } from "../../hooks/useDebounce";
import { categorySchema, foodSchema, type CategoryFormInput, type FoodFormInput } from "../../schemas/forms";
import { foodService } from "../../services/food";
import type { Category, FoodItem } from "../../types/api";
import { errorMessage, parseError } from "../../utils/errors";
import { formatCurrency } from "../../utils/format";

const MAX_IMAGE_MB = 5;

function FoodForm({ item, categories, onClose, onSaved }: { item: FoodItem | null; categories: Category[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(item?.image ?? null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<FoodFormInput>({
    resolver: zodResolver(foodSchema),
    defaultValues: item
      ? { name: item.name, category: String(item.category), description: item.description, price: item.price, preparation_minutes: String(item.preparation_minutes), is_vegetarian: item.is_vegetarian, is_active: item.is_active, initial_stock: "" }
      : { name: "", category: "", description: "", price: "", preparation_minutes: "10", is_vegetarian: true, is_active: true, initial_stock: "0" },
  });

  useEffect(() => () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);

  const pick = (f: File | undefined) => {
    setFileError(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) return setFileError("Please choose an image file.");
    if (f.size > MAX_IMAGE_MB * 1024 * 1024) return setFileError(`Image must be smaller than ${MAX_IMAGE_MB} MB.`);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const submit = handleSubmit(async (v) => {
    setServerError(null);
    const form = new FormData();
    form.append("name", v.name);
    form.append("category", v.category);
    form.append("description", v.description);
    form.append("price", v.price);
    form.append("preparation_minutes", v.preparation_minutes);
    form.append("is_vegetarian", String(v.is_vegetarian));
    form.append("is_active", String(v.is_active));
    if (!item && v.initial_stock) form.append("initial_stock", v.initial_stock);
    if (file) form.append("image", file);
    try {
      if (item) await foodService.updateItem(item.id, form); else await foodService.createItem(form);
      toast.success(item ? "Food item updated" : "Food item added");
      onSaved();
      onClose();
    } catch (e) {
      const p = parseError(e);
      const field = (["name", "category", "description", "price", "preparation_minutes", "image", "non_field_errors"] as const).find((f) => p.fields[f]);
      if (field && field !== "image" && field !== "non_field_errors") setError(field, { message: p.fields[field] });
      else setServerError(p.fields.image ?? p.fields.non_field_errors ?? p.message);
    }
  });

  return (
    <Modal open title={item ? `Edit ${item.name}` : "Add food item"} onClose={onClose} wide
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button form="food-form" type="submit" loading={isSubmitting}>{item ? "Save changes" : "Add item"}</Button></>}>
      <form id="food-form" onSubmit={submit} noValidate className="space-y-4">
        <InlineError message={serverError} />
        <div className="flex items-center gap-4">
          <FoodImage src={preview} alt="Preview" className="h-20 w-20 rounded-lg" />
          <div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium hover:border-primary-300"><ImagePlus className="h-4 w-4" />{preview ? "Change photo" : "Upload photo"}
              <input type="file" accept="image/*" className="sr-only" aria-label="Food photo" onChange={(e) => pick(e.target.files?.[0])} /></label>
            <p className="mt-1 text-xs text-ink-400">JPG or PNG, up to {MAX_IMAGE_MB} MB.</p>
            {fileError && <p role="alert" className="text-xs text-red-600">{fileError}</p>}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput id="f-name" label="Name" required error={errors.name?.message} {...register("name")} />
          <SelectInput id="f-category" label="Category" required error={errors.category?.message} {...register("category")}>
            <option value="">Select category</option>{categories.filter((c) => c.is_active || c.id === item?.category).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </SelectInput>
          <TextInput id="f-price" label="Price (₹)" required inputMode="decimal" error={errors.price?.message} {...register("price")} />
          <TextInput id="f-prep" label="Preparation time (min)" inputMode="numeric" error={errors.preparation_minutes?.message} {...register("preparation_minutes")} />
          {!item && <TextInput id="f-stock" label="Initial stock" inputMode="numeric" hint="Can be changed later in Inventory." error={errors.initial_stock?.message} {...register("initial_stock")} />}
        </div>
        <TextArea id="f-desc" label="Description" error={errors.description?.message} {...register("description")} />
        <div className="flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 rounded border-line text-primary-500" {...register("is_vegetarian")} />Vegetarian</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 rounded border-line text-primary-500" {...register("is_active")} />Visible on menu</label>
        </div>
      </form>
    </Modal>
  );
}

function CategoryForm({ category, onClose, onSaved }: { category: Category | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<CategoryFormInput>({ resolver: zodResolver(categorySchema), defaultValues: { name: category?.name ?? "", description: category?.description ?? "" } });
  const submit = handleSubmit(async (v) => {
    try {
      if (category) await foodService.updateCategory(category.id, v); else await foodService.createCategory(v);
      toast.success("Category saved");
      onSaved();
      onClose();
    } catch (e) {
      const p = parseError(e);
      setError("name", { message: p.fields.name ?? p.message });
    }
  });
  return (
    <Modal open title={category ? "Edit category" : "Add category"} onClose={onClose}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button form="cat-form" type="submit" loading={isSubmitting}>Save</Button></>}>
      <form id="cat-form" onSubmit={submit} noValidate className="space-y-4">
        <TextInput id="c-name" label="Name" required error={errors.name?.message} {...register("name")} />
        <TextInput id="c-desc" label="Description" error={errors.description?.message} {...register("description")} />
      </form>
    </Modal>
  );
}

export default function AdminFoodPage() {
  const toast = useToast();
  const [tab, setTab] = useState<"items" | "categories">("items");
  const [searchText, setSearchText] = useState("");
  const search = useDebounce(searchText);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<FoodItem | "new" | null>(null);
  const [editingCat, setEditingCat] = useState<Category | "new" | null>(null);
  const categories = useAsync(() => foodService.categories(), []);
  const items = useAsync(() => foodService.items({ search, page }), [search, page]);

  const toggleItem = async (f: FoodItem) => {
    try { await foodService.setItemActive(f.id, !f.is_active); toast.success(f.is_active ? `${f.name} hidden from the menu` : `${f.name} is visible again`); await items.reload(); } catch (e) { toast.error(errorMessage(e)); }
  };
  const toggleCat = async (c: Category) => {
    try { await foodService.updateCategory(c.id, { is_active: !c.is_active }); await categories.reload(); } catch (e) { toast.error(errorMessage(e)); }
  };
  const tabClass = (a: boolean) => `border-b-2 px-4 py-2 text-sm font-medium ${a ? "border-primary-500 text-primary-700" : "border-transparent text-ink-500 hover:text-ink-900"}`;

  return (
    <div>
      <PageHeader title="Food & categories" subtitle="Hiding an item keeps it in past orders; it just disappears from the menu."
        actions={tab === "items" ? <Button onClick={() => setEditing("new")} disabled={!categories.data?.length}><Plus className="h-4 w-4" />Add item</Button> : <Button onClick={() => setEditingCat("new")}><Plus className="h-4 w-4" />Add category</Button>} />
      <div className="mb-4 flex border-b border-line" role="tablist">
        <button role="tab" aria-selected={tab === "items"} className={tabClass(tab === "items")} onClick={() => setTab("items")}>Food items</button>
        <button role="tab" aria-selected={tab === "categories"} className={tabClass(tab === "categories")} onClick={() => setTab("categories")}>Categories</button>
      </div>

      {tab === "items" ? (
        <>
          {categories.data?.length === 0 && <p className="mb-4 rounded-lg bg-accent-50 px-4 py-3 text-sm text-ink-700">Create a category first, then you can add food items.</p>}
          <div className="relative mb-4 max-w-sm"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" /><input aria-label="Search food items" value={searchText} onChange={(e) => { setSearchText(e.target.value); setPage(1); }} placeholder="Search items" className="input pl-9" /></div>
          {items.loading ? <PageLoader /> : items.error ? <ErrorState message={items.error} onRetry={items.reload} /> : items.data && items.data.results.length ? (
            <>
              <Table>
                <thead><tr><Th>Item</Th><Th>Category</Th><Th>Price</Th><Th>Stock</Th><Th>Status</Th><Th /></tr></thead>
                <tbody>{items.data.results.map((f) => (
                  <tr key={f.id} className={f.is_active ? "" : "bg-canvas/60"}>
                    <Td><div className="flex items-center gap-3"><FoodImage src={f.image} alt={f.name} seed={f.category} className="h-10 w-10 rounded-lg" /><span className="font-medium text-ink-900">{f.name}</span><VegMark veg={f.is_vegetarian} /></div></Td>
                    <Td className="text-ink-500">{f.category_name}</Td><Td className="font-medium">{formatCurrency(f.price)}</Td>
                    <Td>{f.available_quantity === 0 ? <Badge tone="red">Out of stock</Badge> : f.available_quantity}</Td>
                    <Td>{f.is_active ? <Badge tone="green">Visible</Badge> : <Badge>Hidden</Badge>}</Td>
                    <Td><div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Edit ${f.name}`} onClick={() => setEditing(f)}><Pencil className="h-4 w-4" /></Button>
                      <Button size="sm" variant="ghost" aria-label={f.is_active ? `Hide ${f.name}` : `Show ${f.name}`} onClick={() => void toggleItem(f)}><Power className="h-4 w-4" />{f.is_active ? "Hide" : "Show"}</Button>
                    </div></Td>
                  </tr>))}</tbody>
              </Table>
              <Pagination page={page} count={items.data.count} onChange={setPage} />
            </>
          ) : <EmptyState icon={<Utensils className="h-6 w-6" />} title="No food items" message="Add your first menu item." />}
        </>
      ) : categories.loading ? <PageLoader /> : categories.error ? <ErrorState message={categories.error} onRetry={categories.reload} /> : categories.data?.length ? (
        <Table>
          <thead><tr><Th>Name</Th><Th>Description</Th><Th>Active items</Th><Th>Status</Th><Th /></tr></thead>
          <tbody>{categories.data.map((c) => (
            <tr key={c.id}><Td className="font-medium text-ink-900">{c.name}</Td><Td className="text-ink-500">{c.description || "—"}</Td><Td>{c.item_count}</Td>
              <Td>{c.is_active ? <Badge tone="green">Active</Badge> : <Badge>Hidden</Badge>}</Td>
              <Td><div className="flex justify-end gap-1"><Button size="sm" variant="ghost" aria-label={`Edit ${c.name}`} onClick={() => setEditingCat(c)}><Pencil className="h-4 w-4" /></Button><Button size="sm" variant="ghost" onClick={() => void toggleCat(c)}><Power className="h-4 w-4" />{c.is_active ? "Hide" : "Show"}</Button></div></Td></tr>))}</tbody>
        </Table>
      ) : <EmptyState title="No categories yet" message="Categories group your menu (Breakfast, Meals, Snacks…)." />}

      {editing && categories.data && <FoodForm item={editing === "new" ? null : editing} categories={categories.data} onClose={() => setEditing(null)} onSaved={() => { void items.reload(); void categories.reload(); }} />}
      {editingCat && <CategoryForm category={editingCat === "new" ? null : editingCat} onClose={() => setEditingCat(null)} onSaved={() => { void categories.reload(); void items.reload(); }} />}
    </div>
  );
}
