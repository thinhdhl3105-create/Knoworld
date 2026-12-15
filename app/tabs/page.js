import TabShell from './TabShell';

// v121: Knoworld dạng nhiều tab khi cài thành app trên máy tính.
export const metadata = {
  title: 'Knoworld',
  robots: { index: false, follow: false },
};

export default function TabsPage() {
  return <TabShell />;
}
