import { Marca } from '@/components/Marca';

export default function LayoutPublic({ children }: { children: React.ReactNode }) {
  return (
    <main className="centrat">
      <Marca />
      {children}
    </main>
  );
}
