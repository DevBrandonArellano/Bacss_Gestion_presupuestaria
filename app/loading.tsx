export default function Loading() {
  return (
    <div className="flex min-h-[60vh] flex-1 items-center justify-center p-8" role="status" aria-label="Cargando">
      <div className="flex size-20 items-center justify-center rounded-full neu-raised">
        <div className="size-10 animate-spin rounded-full border-4 border-transparent border-t-primary neu-inset-sm" />
      </div>
    </div>
  );
}
