import { Search, SlidersHorizontal, Utensils } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { FoodCard } from "../../components/FoodCard";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/Feedback";
import { Button } from "../../components/ui/Button";
import { PageHeader } from "../../components/ui/Layout";
import { Pagination } from "../../components/ui/Pagination";
import { useAsync } from "../../hooks/useAsync";
import { useDebounce } from "../../hooks/useDebounce";
import { foodService } from "../../services/food";

const SORTS = [
  { value: "", label: "Recommended" },
  { value: "price", label: "Price: low to high" },
  { value: "-price", label: "Price: high to low" },
  { value: "name", label: "Name: A–Z" },
];

export default function MenuPage() {
  const [params, setParams] = useSearchParams();
  const category = params.get("category") ?? "";
  const veg = params.get("veg") ?? "";
  const inStock = params.get("stock") === "1";
  const ordering = params.get("sort") ?? "";
  const page = Number(params.get("page") ?? 1);
  const [searchText, setSearchText] = useState(params.get("search") ?? "");
  const search = useDebounce(searchText);

  const update = (changes: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (resetPage) next.delete("page");
    setParams(next, { replace: true });
  };

  // keep the URL in sync with the (debounced) search box
  useEffect(() => {
    if ((params.get("search") ?? "") !== search) update({ search: search || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const categories = useAsync(() => foodService.categories(), []);
  const items = useAsync(
    () => foodService.items({ search: params.get("search") ?? "", category: category ? Number(category) : "", is_vegetarian: veg === "" ? "" : veg === "1", available: inStock || undefined, ordering, page }),
    [params.toString()],
  );

  const chip = (active: boolean) => `whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-medium transition ${active ? "border-primary-500 bg-primary-500 text-white" : "border-line bg-white text-ink-700 hover:border-primary-300"}`;
  const filtersActive = !!(category || veg || inStock || ordering || params.get("search"));

  return (
    <div>
      <PageHeader title="Menu" subtitle="Everything the canteen is serving, with live availability." />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input value={searchText} onChange={(e) => setSearchText(e.target.value)} aria-label="Search food" placeholder="Search by name…" className="input h-11 pl-9" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <SlidersHorizontal className="h-4 w-4 text-ink-400" />
          <span className="sr-only">Sort by</span>
          <select aria-label="Sort by" value={ordering} onChange={(e) => update({ sort: e.target.value || null })} className="input h-11 sm:w-52">
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
      </div>

      <div className="mb-6 flex gap-2 overflow-x-auto pb-1" role="toolbar" aria-label="Filters">
        <button className={chip(!category)} onClick={() => update({ category: null })}>All</button>
        {categories.data?.map((c) => <button key={c.id} className={chip(category === String(c.id))} onClick={() => update({ category: String(c.id) })}>{c.name}</button>)}
        <span className="mx-1 w-px shrink-0 bg-line" aria-hidden />
        <button className={chip(veg === "1")} aria-pressed={veg === "1"} onClick={() => update({ veg: veg === "1" ? null : "1" })}>Veg only</button>
        <button className={chip(inStock)} aria-pressed={inStock} onClick={() => update({ stock: inStock ? null : "1" })}>In stock</button>
      </div>

      {items.loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-72" />)}</div>
      ) : items.error ? (
        <ErrorState message={items.error} onRetry={items.reload} />
      ) : items.data && items.data.results.length > 0 ? (
        <>
          <p className="mb-3 text-sm text-ink-500">{items.data.count} item{items.data.count === 1 ? "" : "s"}</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{items.data.results.map((f) => <FoodCard key={f.id} item={f} />)}</div>
          <Pagination page={page} count={items.data.count} onChange={(p) => update({ page: String(p) }, false)} />
        </>
      ) : (
        <EmptyState icon={<Utensils className="h-6 w-6" />} title="No food found" message={filtersActive ? "Try removing a filter or searching for something else." : "The menu is empty right now."}
          action={filtersActive ? <Button variant="outline" onClick={() => { setSearchText(""); setParams({}, { replace: true }); }}>Clear filters</Button> : undefined} />
      )}
    </div>
  );
}
