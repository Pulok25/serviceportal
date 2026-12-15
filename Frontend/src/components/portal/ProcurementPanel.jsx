import { useEffect, useState } from "react";
import { api } from "../../api/client";
import StatusBadge from "../StatusBadge";

export default function ProcurementPanel({ role }) {
  const isSuperAdmin = role === "super_admin";
  const [subTab, setSubTab] = useState("requests");
  const [partsRequests, setPartsRequests] = useState([]);
  const [parts, setParts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [supplierQuotes, setSupplierQuotes] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [grns, setGrns] = useState([]);
  const [payments, setPayments] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [prForm, setPrForm] = useState({
    procurementScenario: "normal_unavailable",
    partId: "",
    partName: "",
    oemPartNumber: "",
    generatorBrand: "",
    engineModel: "",
    quantity: 1,
    operationalNotes: "",
  });

  const [supForm, setSupForm] = useState({ name: "", contactPerson: "", phone: "", email: "", address: "" });
  const [poForm, setPoForm] = useState({ supplierId: "", partsRequestId: "", partId: "", partName: "", quantity: 1, unitPurchasePrice: 0 });
  const [payForm, setPayForm] = useState({ supplierId: "", supplierInvoiceNumber: "", invoiceAmount: 0, paidAmount: 0, paymentMethod: "BankTransfer" });

  async function loadAll() {
    setError("");
    try {
      const calls = [api("/api/procurement/parts-requests"), api("/api/catalog/parts")];
      if (isSuperAdmin) {
        calls.push(
          api("/api/procurement/suppliers"),
          api("/api/procurement/supplier-quotations"),
          api("/api/procurement/purchase-orders"),
          api("/api/procurement/grn"),
          api("/api/procurement/supplier-payments")
        );
      }
      const res = await Promise.all(calls);
      setPartsRequests(res[0].partsRequests || []);
      setParts(res[1].parts || []);
      if (isSuperAdmin) {
        setSuppliers(res[2].suppliers || []);
        setSupplierQuotes(res[3].quotations || []);
        setPurchaseOrders(res[4].purchaseOrders || []);
        setGrns(res[5].grns || []);
        setPayments(res[6].payments || []);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, [isSuperAdmin]);

  async function createPartsRequest(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      const selectedPart = parts.find((p) => p._id === prForm.partId);
      await api("/api/procurement/parts-requests", {
        method: "POST",
        body: {
          procurementScenario: prForm.procurementScenario,
          generatorBrand: prForm.generatorBrand,
          engineModel: prForm.engineModel,
          operationalNotes: prForm.operationalNotes,
          items: [
            {
              partId: selectedPart?._id,
              partName: selectedPart?.name || prForm.partName,
              oemPartNumber: selectedPart?.oemPartNumber || prForm.oemPartNumber,
              quantity: Number(prForm.quantity) || 1,
            },
          ],
        },
      });
      setMessage("Parts request created.");
      setPrForm({ ...prForm, partName: "", oemPartNumber: "", operationalNotes: "" });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function updatePrStatus(id, status) {
    setError("");
    setMessage("");
    try {
      await api(`/api/procurement/parts-requests/${id}/status`, { method: "PATCH", body: { status } });
      setMessage(`Updated to ${status}.`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function createSupplier(e) {
    e.preventDefault();
    try {
      await api("/api/procurement/suppliers", { method: "POST", body: supForm });
      setSupForm({ name: "", contactPerson: "", phone: "", email: "", address: "" });
      setMessage("Supplier created.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function createPo(e) {
    e.preventDefault();
    try {
      const p = parts.find((x) => x._id === poForm.partId);
      await api("/api/procurement/purchase-orders", {
        method: "POST",
        body: {
          supplierId: poForm.supplierId,
          partsRequestId: poForm.partsRequestId || undefined,
          items: [
            {
              partId: p?._id,
              partName: p?.name || poForm.partName,
              quantity: Number(poForm.quantity),
              unitPurchasePrice: Number(poForm.unitPurchasePrice),
            },
          ],
        },
      });
      setMessage("Purchase Order issued (stock unchanged until GRN).");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function receivePoAsGrn(po) {
    try {
      await api("/api/procurement/grn", {
        method: "POST",
        body: {
          purchaseOrderId: po._id,
          approveImmediately: true,
          items: po.items.map((i) => ({
            partId: i.partId,
            partName: i.partName,
            orderedQuantity: i.quantity,
            receivedQuantity: i.quantity - (i.receivedQuantity || 0),
            unitPurchasePrice: i.unitPurchasePrice,
          })),
        },
      });
      setMessage("GRN approved, stock increased, and Manager notified.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function recordSupplierPayment(e) {
    e.preventDefault();
    try {
      await api("/api/procurement/supplier-payments", {
        method: "POST",
        body: {
          ...payForm,
          invoiceAmount: Number(payForm.invoiceAmount),
          paidAmount: Number(payForm.paidAmount),
        },
      });
      setMessage("Supplier payment recorded.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  const tabs = [
    { key: "requests", label: "Parts Requests" },
    ...(isSuperAdmin
      ? [
          { key: "suppliers", label: "Suppliers" },
          { key: "pos", label: "Purchase Orders" },
          { key: "grns", label: "GRNs" },
          { key: "payments", label: "Supplier Payments" },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setSubTab(t.key)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium border ${
              subTab === t.key
                ? "bg-ink-primary text-white border-ink-primary"
                : "bg-surface-card text-ink-secondary border-surface-border"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300">{error}</div>}
      {message && <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-sm text-emerald-700 dark:text-emerald-300">{message}</div>}

      {subTab === "requests" && (
        <div className="space-y-5">
          <form onSubmit={createPartsRequest} className="bg-surface-card rounded-2xl border border-surface-border p-5 space-y-3">
            <h3 className="font-display font-bold text-base">Create Parts Procurement Request</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              <select
                value={prForm.procurementScenario}
                onChange={(e) => setPrForm({ ...prForm, procurementScenario: e.target.value })}
                className="input-rounded"
              >
                <option value="in_stock">Scenario A: In Stock</option>
                <option value="normal_unavailable">Scenario B: Normal Unavailable (1–2 days)</option>
                <option value="model_based">Scenario C: Model-Based / Specialized (7–15 days)</option>
              </select>
              <select
                value={prForm.partId}
                onChange={(e) => setPrForm({ ...prForm, partId: e.target.value })}
                className="input-rounded"
              >
                <option value="">Select Catalog Part (or enter below)</option>
                {parts.map((p) => (
                  <option key={p._id} value={p._id}>{p.name} ({p.brand})</option>
                ))}
              </select>
              <input type="number" min={1} value={prForm.quantity} onChange={(e) => setPrForm({ ...prForm, quantity: e.target.value })} placeholder="Qty" className="input-rounded" />
              <input placeholder="Part Name (if not in catalog)" value={prForm.partName} onChange={(e) => setPrForm({ ...prForm, partName: e.target.value })} className="input-rounded" />
              <input placeholder="OEM Part #" value={prForm.oemPartNumber} onChange={(e) => setPrForm({ ...prForm, oemPartNumber: e.target.value })} className="input-rounded" />
              <input placeholder="Generator Brand / Engine Model" value={prForm.generatorBrand} onChange={(e) => setPrForm({ ...prForm, generatorBrand: e.target.value })} className="input-rounded" />
            </div>
            <button type="submit" className="btn-pill-primary !py-2 !px-5">Submit Parts Request</button>
          </form>

          <div className="space-y-3">
            {partsRequests.map((pr) => (
              <div key={pr._id} className="bg-surface-card rounded-2xl border border-surface-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm">{pr.requestNumber}</span>
                    <StatusBadge status={pr.status} />
                    <span className="text-xs text-ink-secondary">Est: {pr.estimatedLeadTime}</span>
                  </div>
                  <p className="text-xs text-ink-secondary">
                    {pr.items?.map((i) => `${i.partName} x${i.quantity}`).join(", ")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {pr.status === "Received" && (
                    <button type="button" onClick={() => updatePrStatus(pr._id, "Customer Informed")} className="btn-pill-outline !py-1 !px-3 !text-xs">
                      Mark Customer Informed
                    </button>
                  )}
                  {["Received", "Customer Informed"].includes(pr.status) && (
                    <button type="button" onClick={() => updatePrStatus(pr._id, "Delivered")} className="btn-pill-primary !py-1 !px-3 !text-xs">
                      Mark Delivered
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {isSuperAdmin && subTab === "suppliers" && (
        <div className="space-y-4">
          <form onSubmit={createSupplier} className="bg-surface-card rounded-2xl border border-surface-border p-5 space-y-3">
            <h3 className="font-display font-bold text-base">Add Supplier</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              <input required placeholder="Supplier Name" value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} className="input-rounded" />
              <input placeholder="Contact Person" value={supForm.contactPerson} onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })} className="input-rounded" />
              <input placeholder="Phone" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} className="input-rounded" />
            </div>
            <button type="submit" className="btn-pill-primary !py-2 !px-5">Save Supplier</button>
          </form>
          <div className="grid sm:grid-cols-2 gap-3">
            {suppliers.map((s) => (
              <div key={s._id} className="bg-surface-card rounded-2xl border border-surface-border p-4">
                <p className="font-bold">{s.name}</p>
                <p className="text-xs text-ink-secondary">{s.contactPerson} · {s.phone} · {s.email}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {isSuperAdmin && subTab === "pos" && (
        <div className="space-y-4">
          <form onSubmit={createPo} className="bg-surface-card rounded-2xl border border-surface-border p-5 space-y-3">
            <h3 className="font-display font-bold text-base">Issue Purchase Order (Super Admin Only)</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              <select required value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })} className="input-rounded">
                <option value="">Select Supplier</option>
                {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
              <select value={poForm.partsRequestId} onChange={(e) => setPoForm({ ...poForm, partsRequestId: e.target.value })} className="input-rounded">
                <option value="">Link Parts Request (optional)</option>
                {partsRequests.map((pr) => <option key={pr._id} value={pr._id}>{pr.requestNumber}</option>)}
              </select>
              <select value={poForm.partId} onChange={(e) => setPoForm({ ...poForm, partId: e.target.value })} className="input-rounded">
                <option value="">Select Catalog Part</option>
                {parts.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
              <input placeholder="Part Name (if custom)" value={poForm.partName} onChange={(e) => setPoForm({ ...poForm, partName: e.target.value })} className="input-rounded" />
              <input type="number" min={1} value={poForm.quantity} onChange={(e) => setPoForm({ ...poForm, quantity: e.target.value })} placeholder="Qty" className="input-rounded" />
              <input type="number" min={0} value={poForm.unitPurchasePrice} onChange={(e) => setPoForm({ ...poForm, unitPurchasePrice: e.target.value })} placeholder="Unit Purchase Price" className="input-rounded" />
            </div>
            <button type="submit" className="btn-pill-primary !py-2 !px-5">Issue PO</button>
          </form>

          <div className="space-y-3">
            {purchaseOrders.map((po) => (
              <div key={po._id} className="bg-surface-card rounded-2xl border border-surface-border p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="font-mono font-bold text-sm">{po.poNumber}</span>
                  <span className="ml-2 text-xs text-ink-secondary">{po.supplierId?.name} · ৳{po.totalAmount}</span>
                  <div className="mt-1"><StatusBadge status={po.status} /></div>
                </div>
                {po.status !== "Received" && po.status !== "Cancelled" && (
                  <button type="button" onClick={() => receivePoAsGrn(po)} className="btn-pill-outline !py-1.5 !px-3 !text-xs">
                    Receive Goods (GRN)
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {isSuperAdmin && subTab === "grns" && (
        <div className="space-y-3">
          {grns.map((g) => (
            <div key={g._id} className="bg-surface-card rounded-2xl border border-surface-border p-4">
              <div className="flex justify-between">
                <span className="font-mono font-bold text-sm">{g.grnNumber}</span>
                <StatusBadge status={g.status} />
              </div>
              <p className="text-xs text-ink-secondary mt-1">
                PO: {g.purchaseOrderId?.poNumber} · Supplier: {g.supplierId?.name} · Total Cost: ৳{g.totalPurchaseCost}
              </p>
            </div>
          ))}
        </div>
      )}

      {isSuperAdmin && subTab === "payments" && (
        <div className="space-y-4">
          <form onSubmit={recordSupplierPayment} className="bg-surface-card rounded-2xl border border-surface-border p-5 space-y-3">
            <h3 className="font-display font-bold text-base">Record Supplier Payment</h3>
            <div className="grid sm:grid-cols-4 gap-3">
              <select required value={payForm.supplierId} onChange={(e) => setPayForm({ ...payForm, supplierId: e.target.value })} className="input-rounded">
                <option value="">Supplier</option>
                {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
              <input placeholder="Supplier Invoice #" value={payForm.supplierInvoiceNumber} onChange={(e) => setPayForm({ ...payForm, supplierInvoiceNumber: e.target.value })} className="input-rounded" />
              <input type="number" min={0} placeholder="Invoice Amount" value={payForm.invoiceAmount} onChange={(e) => setPayForm({ ...payForm, invoiceAmount: e.target.value })} className="input-rounded" />
              <input type="number" min={0} placeholder="Paid Amount" value={payForm.paidAmount} onChange={(e) => setPayForm({ ...payForm, paidAmount: e.target.value })} className="input-rounded" />
            </div>
            <button type="submit" className="btn-pill-primary !py-2 !px-5">Record Payment</button>
          </form>
          <div className="space-y-2">
            {payments.map((p) => (
              <div key={p._id} className="bg-surface-card rounded-2xl border border-surface-border p-4 flex justify-between text-sm">
                <span><strong className="font-mono">{p.paymentNumber}</strong> — {p.supplierId?.name}</span>
                <span>Paid: ৳{p.paidAmount} / ৳{p.invoiceAmount} ({p.paymentStatus})</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
