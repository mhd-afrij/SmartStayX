import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DataTable from '../../components/ui/DataTable';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs';
import ThemeToggle from '../../components/dashboard/ThemeToggle';

describe('SaaS Dashboard shadcn/ui Components', () => {
  it('DataTable renders rows, filters by search, and paginates', () => {
    const columns = [
      { accessorKey: 'name', header: 'Name' },
      { accessorKey: 'city', header: 'City' },
    ];
    const data = [
      { name: 'Ocean View', city: 'Colombo' },
      { name: 'Hillside Villa', city: 'Kandy' },
      { name: 'Beach Resort', city: 'Galle' },
    ];

    render(<DataTable columns={columns} data={data} pageSize={2} searchPlaceholder="Search hotels..." />);

    expect(screen.getByText('Ocean View')).toBeInTheDocument();
    expect(screen.getByText('Hillside Villa')).toBeInTheDocument();
    expect(screen.queryByText('Beach Resort')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Next page'));
    expect(screen.getByText('Beach Resort')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Search hotels...'), {
      target: { value: 'Kandy' },
    });
    expect(screen.getByText('Hillside Villa')).toBeInTheDocument();
    expect(screen.queryByText('Ocean View')).not.toBeInTheDocument();
  });

  it('Tabs switches between panels cleanly', () => {
    render(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTrigger value="a">First</TabsTrigger>
          <TabsTrigger value="b">Second</TabsTrigger>
        </TabsList>
        <TabsContent value="a">Panel A</TabsContent>
        <TabsContent value="b">Panel B</TabsContent>
      </Tabs>
    );

    expect(screen.getByText('Panel A')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Second'));
    expect(screen.getByText('Panel B')).toBeInTheDocument();
  });

  it('ThemeToggle toggles light and dark classes on documentElement', () => {
    localStorage.clear();
    render(
      <MemoryRouter>
        <ThemeToggle />
      </MemoryRouter>
    );

    const btn = screen.getByRole('button');
    fireEvent.click(btn);
    expect(
      document.documentElement.classList.contains('light') ||
        document.documentElement.classList.contains('dark')
    ).toBe(true);
    expect(vi.isMockFunction(btn.onclick)).toBe(false);
  });
});
