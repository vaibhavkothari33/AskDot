interface Props {
  title: string;
  description: string;
  children: React.ReactNode;
}

/** Title and help on the left, controls on the right (stacked on mobile). */
export function SettingsSection({ title, description, children }: Props) {
  return (
    <section className="grid gap-4 py-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-muted-foreground mt-1 text-sm">{description}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}
