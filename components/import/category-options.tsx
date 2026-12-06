export interface CategoryOptionGroup {
  id: string;
  name: string;
  kind: "EXPENSE" | "INCOME";
  subcategories: { id: string; name: string }[];
}

/** `<option>`s de categorías de un tipo, con las subcategorías sangradas debajo de su categoría. */
export function CategoryOptions({ categories, kind }: { categories: CategoryOptionGroup[]; kind: "EXPENSE" | "INCOME" }) {
  return (
    <>
      {categories
        .filter((category) => category.kind === kind)
        .flatMap((category) => [
          <option key={category.id} value={category.id}>
            {category.name}
          </option>,
          ...category.subcategories.map((sub) => (
            <option key={sub.id} value={sub.id}>
              {`  ↳ ${sub.name}`}
            </option>
          )),
        ])}
    </>
  );
}
