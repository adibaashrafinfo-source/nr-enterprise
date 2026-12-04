import "@testing-library/jest-dom/vitest";
import * as db from "@/mocks/seed";
import { demoCustomers, demoEnquiries, demoInvoices, demoSuppliers, demoUsers } from "./demo-data";

// App ships with empty admin data; tests need sample rows.
db.users.splice(0, db.users.length, ...demoUsers);
db.customers.push(...demoCustomers);
db.suppliers.push(...demoSuppliers);
db.invoices.push(...demoInvoices);
db.enquiries.push(...demoEnquiries);

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});
