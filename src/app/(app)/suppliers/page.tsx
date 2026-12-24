import { requireSession } from '@/app/context';
import { Avatar } from '@/components/ui/Avatar';
import { money } from '@/domain/money';
import { formatIban } from '@/domain/tax';
import { listSuppliers } from '@/services/suppliers';

export const metadata = { title: 'Suppliers' };

export default async function SuppliersPage() {
  const { db, ctx } = await requireSession();
  const suppliers = await listSuppliers(db, ctx);
  return (
    <>
      <header className="bar">
        <h1>Suppliers</h1>
        <span className="tag">{suppliers.length}</span>
        <span className="muted small">Saved automatically with their first invoice.</span>
      </header>
      <div className="table">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Tax ID</th>
              <th>IBAN</th>
              <th className="right">Invoices</th>
              <th className="right">Total</th>
            </tr>
          </thead>
          <tbody>
            {suppliers.map((supplier) => (
              <tr key={supplier.id}>
                <td>
                  <span className="row">
                    <Avatar name={supplier.name} color={supplier.id} />
                    <b>{supplier.name}</b>
                  </span>
                </td>
                <td>{supplier.taxId}</td>
                <td className="num nowrap">{formatIban(supplier.iban)}</td>
                <td className="right num">{supplier.invoices}</td>
                <td className="right num">{money(supplier.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
