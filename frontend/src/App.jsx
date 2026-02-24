import { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";

const API_BASE = "http://127.0.0.1:8000";

export default function App() {
  // data
  const [cars, setCars] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [sales, setSales] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  // tabs
  const [activeTab, setActiveTab] = useState("cars"); // cars | customers | sales

  // top search
  const [searchMode, setSearchMode] = useState("cars"); // cars | customers
  const [query, setQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);

  // detail
  const [selectedCar, setSelectedCar] = useState(null);
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  // create car
  const [carMsg, setCarMsg] = useState("");
  const [carErr, setCarErr] = useState("");
  const [carForm, setCarForm] = useState({
    stock_number: "",
    name: "",
    chassis_number: "",
    license_plate: "",
    buy_price: "",
    sell_price: "",
    is_registered: false,
    registration_book_location: "",
  });

  // create customer
  const [custMsg, setCustMsg] = useState("");
  const [custErr, setCustErr] = useState("");
  const [custForm, setCustForm] = useState({
    name: "",
    phone: "",
    id_number: "",
    address: "",
  });

  // create sale
  const [saleMsg, setSaleMsg] = useState("");
  const [saleErr, setSaleErr] = useState("");
  const [saleForm, setSaleForm] = useState({
    customer_id: "",
    car_stock_number: "",
    sale_type: "CASH", // CASH / CREDIT / SWAP / TOP_UP
    sale_price: "",
    currency: "USD",
    deposit: "0",
    swap_value: "0",
    due_date: "", // optional
  });

  // EDIT MODE (cars)
  const [editingCar, setEditingCar] = useState(null);
  const [editMsg, setEditMsg] = useState("");
  const [editErr, setEditErr] = useState("");
  const [editForm, setEditForm] = useState({
    status: "IN_STOCK",
    registration_book_location: "",
    sell_price: "",
    license_plate: "",
    is_registered: false,
  });

  const [payMsg, setPayMsg] = useState("");
  const [payErr, setPayErr] = useState("");
  const [payForm, setPayForm] = useState({ sale_id: "", amount: "" });

  function updatePayField(key, value) {
    setPayForm((p) => ({ ...p, [key]: value }));
  }
  
  async function handleAddPayment(e) {
    e.preventDefault();
    setPayMsg("");
    setPayErr("");
    
    
    try {
      const payload = {
      sale_id: Number(payForm.sale_id),
      amount: Number(payForm.amount),
      currency: "USD", // you can make this dynamic later
      payment_date: new Date().toISOString().split("T")[0], // today
      note: "Manual payment",
    };

    const res = await fetch(`${API_BASE}/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok || data?.error) throw new Error(data?.error || "Failed to add payment");

    setPayMsg("Payment added ✅");
    setPayForm({ sale_id: "", amount: "" });
    await loadAll();
  } catch (err) {
    setPayErr(err.message || "Error adding payment");
  }
}

  async function loadAll() {
    setLoading(true);
    try {
      const [carsRes, custRes, salesRes, payRes] = await Promise.all([
        fetch(`${API_BASE}/cars`),
        fetch(`${API_BASE}/customers`),
        fetch(`${API_BASE}/sales`),
        fetch(`${API_BASE}/payments`),
      ]);

      const [carsData, custData, salesData, payData] = await Promise.all([
        carsRes.json(),
        custRes.json(),
        salesRes.json(),
        payRes.json(),
      ]);

      setCars(Array.isArray(carsData) ? carsData : []);
      setCustomers(Array.isArray(custData) ? custData : []);
      setSales(Array.isArray(salesData) ? salesData : []);
      setPayments(Array.isArray(payData) ? payData : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  // close dropdown if clicking outside
  useEffect(() => {
    function onDocClick(e) {
      if (!dropdownRef.current) return;
      if (!dropdownRef.current.contains(e.target)) setShowDropdown(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  // helper: when you update lists, keep selected items fresh
  useEffect(() => {
    if (selectedCar) {
      const fresh = cars.find((c) => c.id === selectedCar.id);
      if (fresh) setSelectedCar(fresh);
    }
  }, [cars]); // eslint-disable-line

  useEffect(() => {
    if (selectedCustomer) {
      const fresh = customers.find((c) => c.id === selectedCustomer.id);
      if (fresh) setSelectedCustomer(fresh);
    }
  }, [customers]); // eslint-disable-line

  // SEARCH results
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    if (searchMode === "cars") {
      return cars
        .filter((c) => {
          const a = (c.stock_number || "").toLowerCase();
          const b = (c.name || "").toLowerCase();
          const s = (c.status || "").toLowerCase();
          const ch = (c.chassis_number || "").toLowerCase();
          return a.includes(q) || b.includes(q) || s.includes(q) || ch.includes(q);
        })
        .slice(0, 8);
    }
    return customers
      .filter((c) => {
        const n = (c.name || "").toLowerCase();
        const p = (c.phone || "").toLowerCase();
        const id = (c.id_number || "").toLowerCase();
        return n.includes(q) || p.includes(q) || id.includes(q);
      })
      .slice(0, 8);
  }, [query, searchMode, cars, customers]);

  function pickResult(item) {
    setShowDropdown(false);
    setQuery("");
    if (searchMode === "cars") {
      setActiveTab("cars");
      setSelectedCustomer(null);
      setSelectedCar(item);
      // stop edit mode when picking a new car
      setEditingCar(null);
    } else {
      setActiveTab("customers");
      setSelectedCar(null);
      setSelectedCustomer(item);
      setEditingCar(null);
    }
  }

  // CREATE CAR
  function updateCarField(key, value) {
    setCarForm((p) => ({ ...p, [key]: value }));
  }

  async function handleAddCar(e) {
    e.preventDefault();
    setCarMsg("");
    setCarErr("");
    try {
      const payload = {
        stock_number: carForm.stock_number.trim(),
        name: carForm.name.trim(),
        chassis_number: carForm.chassis_number.trim(),
        license_plate: carForm.license_plate.trim() || null,
        is_registered: !!carForm.is_registered,
        registration_book_location: carForm.registration_book_location.trim() || null,
        buy_price: Number(carForm.buy_price),
        sell_price: carForm.sell_price === "" ? null : Number(carForm.sell_price),
      };

      const res = await fetch(`${API_BASE}/cars`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || data?.error) throw new Error(data?.error || "Failed to create car");

      setCarMsg("Car added ✅");
      setCarForm({
        stock_number: "",
        name: "",
        chassis_number: "",
        license_plate: "",
        buy_price: "",
        sell_price: "",
        is_registered: false,
        registration_book_location: "",
      });

      await loadAll();
    } catch (err) {
      setCarErr(err.message || "Error adding car");
    }
  }

  // EDIT MODE: open
  function startEditCar(car) {
    setEditMsg("");
    setEditErr("");
    setEditingCar(car);
    setSelectedCar(car); // nice UX: also show details for that car
    setEditForm({
      status: car.status || "IN_STOCK",
      registration_book_location: car.registration_book_location || "",
      sell_price: car.sell_price ?? "",
      license_plate: car.license_plate || "",
      is_registered: !!car.is_registered,
    });
    // jump user to cars tab
    setActiveTab("cars");
  }

  function updateEditField(key, value) {
    setEditForm((p) => ({ ...p, [key]: value }));
  }

  async function saveCarEdits(e) {
    e.preventDefault();
    if (!editingCar) return;
    setEditMsg("");
    setEditErr("");

    try {
      const payload = {
        status: editForm.status,
        registration_book_location: editForm.registration_book_location.trim() || null,
        license_plate: editForm.license_plate.trim() || null,
        is_registered: !!editForm.is_registered,
        sell_price: editForm.sell_price === "" ? null : Number(editForm.sell_price),
      };

      const res = await fetch(`${API_BASE}/cars/${editingCar.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || data?.error) throw new Error(data?.error || "Failed to update car");

      setEditMsg("Updated ✅");
      setEditingCar(null);
      await loadAll();
    } catch (err) {
      setEditErr(err.message || "Error updating car");
    }
  }

  // CREATE CUSTOMER
  function updateCustField(key, value) {
    setCustForm((p) => ({ ...p, [key]: value }));
  }

  async function handleAddCustomer(e) {
    e.preventDefault();
    setCustMsg("");
    setCustErr("");
    try {
      const payload = {
        name: custForm.name.trim(),
        phone: custForm.phone.trim(),
        id_number: custForm.id_number.trim(),
        address: custForm.address.trim(),
      };

      const res = await fetch(`${API_BASE}/customers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || data?.error) throw new Error(data?.error || "Failed to create customer");

      setCustMsg("Customer added ✅");
      setCustForm({ name: "", phone: "", id_number: "", address: "" });

      await loadAll();
    } catch (err) {
      setCustErr(err.message || "Error adding customer");
    }
  }

  // CREATE SALE
  function updateSaleField(key, value) {
    setSaleForm((p) => ({ ...p, [key]: value }));
  }

  async function handleCreateSale(e) {
    e.preventDefault();
    setSaleMsg("");
    setSaleErr("");

    try {
      const car = cars.find(
        (c) =>
        (c.stock_number || "").trim().toUpperCase() ===
        (saleForm.car_stock_number || "").trim().toUpperCase()
      );
      
      if (!car) throw new Error("Car not found for that stock number");

      const payload = {
        customer_id: Number(saleForm.customer_id),
        car_id:car_id,
        sale_type: saleForm.sale_type,
        sale_price: Number(saleForm.sale_price),
        currency: saleForm.currency,
        deposit: Number(saleForm.deposit || 0),
        swap_value: Number(saleForm.swap_value || 0),
        due_date: saleForm.due_date || null,
        swap_car: null, // later
      };

      const res = await fetch(`${API_BASE}/sales`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || data?.error) throw new Error(data?.error || "Failed to create sale");

      setSaleMsg("Sale created ✅");
      setSaleForm({
        customer_id: "",
        car_stok_number: "",
        sale_type: "CASH",
        sale_price: "",
        currency: "USD",
        deposit: "0",
        swap_value: "0",
        due_date: "",
      });

      await loadAll();
    } catch (err) {
      setSaleErr(err.message || "Error creating sale");
    }
  }

  // derived
  const carsInStock = useMemo(
    () => cars.filter((c) => c.status === "IN_STOCK" || c.status === "ON_CREDIT"),
    [cars]
  );
  function pillClass(status) {
    if (status === "IN_STOCK") return "pill pill--instock";
    if (status === "ON_CREDIT") return "pill pill--credit";
    if (status === "SOLD") return "pill pill--sold";
    return "pill";
  }
  /* payments update */
  function totalPaidForSale(saleId) {
    return payments
    .filter((p) => p.sale_id === saleId)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  }
  function remainingBalance(sale) {
    const total = Number(sale.sale_price || 0);
    const paid = totalPaidForSale(sale.id);
    return total - paid;
  }
  function remainingClamped(sale) {
    return Math.max(0, remainingBalance(sale));
  }

  function displaySaleStatus(sale) {
    return remainingBalance(sale) <= 0 ? "PAID": (sale.status || "OPEN");
  }

  function saleProfit(sale) {
    const car = cars.find(c => c.id === sale.car_id);
    if (!car) return 0;
    
    const buy = Number(car.buy_price || 0);
    const sell = Number(sale.sale_price || 0);
    return sell - buy;
  }

  
  async function deleteItem(url, successMessage) {
    const ok = window.confirm("Are you sure? This cannot be undone.");
    if (!ok) return;

    try {
      const res = await fetch(url, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data?.detail || data?.error || "Delete failed");
      }

      alert(successMessage);
      await loadAll();
    } catch (err) {
      alert(err.message);
    }
  }




  /* end of functions*/

  return (
    <div className="page">
      {/* Header */}
      <div className="topBar">
        <div className="logo">FleetBooks</div>

        {/* Search */}
        <div className="searchWrap" ref={dropdownRef}>
          <select
            className="select"
            value={searchMode}
            onChange={(e) => {
              setSearchMode(e.target.value);
              setQuery("");
              setShowDropdown(false);
            }}
          >
            <option value="cars">Cars</option>
            <option value="customers">Customers</option>
          </select>

          <div className="searchBox">
            <input
              className="input"
              placeholder={`Search ${searchMode}...`}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowDropdown(true);
              }}
              onFocus={() => setShowDropdown(true)}
            />

            {showDropdown && query.trim() && (
              <div className="dropdown">
                {searchResults.length === 0 ? (
                  <div className="dropdownItem muted">No results</div>
                ) : (
                  searchResults.map((item) => (
                    <button
                      key={item.id}
                      className="dropdownItem"
                      onClick={() => pickResult(item)}
                    >
                      {searchMode === "cars" ? (
                        <>
                          <strong>{item.stock_number}</strong> — {item.name}{" "}
                          <span className={pillClass(item.status)}>{item.status}</span>
                        </>
                      ) : (
                        <>
                          <strong>{item.name}</strong> — {item.phone}{" "}
                          <span className="pill">{item.id_number}</span>
                        </>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        <button
          className={`tab ${activeTab === "cars" ? "active" : ""}`}
          onClick={() => setActiveTab("cars")}
        >
          Cars
        </button>
        <button
          className={`tab ${activeTab === "customers" ? "active" : ""}`}
          onClick={() => setActiveTab("customers")}
        >
          Customers
        </button>
        <button
          className={`tab ${activeTab === "sales" ? "active" : ""}`}
          onClick={() => setActiveTab("sales")}
        >
          Sales
        </button>
      </div>

      {/* CONTENT */}
      {activeTab === "cars" && (
        <>
          <div className="cardGrid">
            {/* Add Car */}
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Add Car</h2>

              {carMsg && <p className="msgOk">{carMsg}</p>}
              {carErr && <p className="msgErr">{carErr}</p>}

              <form onSubmit={handleAddCar} className="form">
                <input
                  className="input"
                  placeholder="Stock Number (e.g. FB003) *"
                  value={carForm.stock_number}
                  onChange={(e) => updateCarField("stock_number", e.target.value)}
                  required
                />
                <input
                  className="input"
                  placeholder="Name (e.g. Toyota Wish) *"
                  value={carForm.name}
                  onChange={(e) => updateCarField("name", e.target.value)}
                  required
                />
                <input
                  className="input"
                  placeholder="Chassis Number *"
                  value={carForm.chassis_number}
                  onChange={(e) => updateCarField("chassis_number", e.target.value)}
                  required
                />
                <input
                  className="input"
                  placeholder="License Plate (optional)"
                  value={carForm.license_plate}
                  onChange={(e) => updateCarField("license_plate", e.target.value)}
                />

                <div className="row">
                  <input
                    className="input"
                    type="number"
                    placeholder="Buy Price *"
                    value={carForm.buy_price}
                    onChange={(e) => updateCarField("buy_price", e.target.value)}
                    required
                  />
                  <input
                    className="input"
                    type="number"
                    placeholder="Sell Price (optional)"
                    value={carForm.sell_price}
                    onChange={(e) => updateCarField("sell_price", e.target.value)}
                  />
                </div>

                <label className="checkRow">
                  <input
                    type="checkbox"
                    checked={carForm.is_registered}
                    onChange={(e) => updateCarField("is_registered", e.target.checked)}
                  />
                  Registered?
                </label>

                <input
                  className="input"
                  placeholder="Registration book location (optional)"
                  value={carForm.registration_book_location}
                  onChange={(e) =>
                    updateCarField("registration_book_location", e.target.value)
                  }
                />

                <button className="btn" type="submit">
                  Add Car
                </button>
              </form>
            </div>

            {/* Edit Car (edit mode card) */}
            <div className="card">
              <h2 style={{ marginTop: 0 }}>Edit Car</h2>

              {!editingCar ? (
                <p className="muted">
                  Click <strong>Edit</strong> on a car in Inventory to update book
                  location / status / prices.
                </p>
              ) : (
                <>
                  {editMsg && <p className="msgOk">{editMsg}</p>}
                  {editErr && <p className="msgErr">{editErr}</p>}

                  <div className="muted" style={{ marginBottom: 10 }}>
                    Editing: <strong>{editingCar.stock_number}</strong> —{" "}
                    {editingCar.name}
                  </div>

                  <form onSubmit={saveCarEdits} className="form">
                    <div className="row">
                      <select
                        className="select"
                        value={editForm.status}
                        onChange={(e) => updateEditField("status", e.target.value)}
                      >
                        <option value="IN_STOCK">IN_STOCK</option>
                        <option value="ON_CREDIT">ON_CREDIT</option>
                        <option value="SOLD">SOLD</option>
                      </select>

                      <input
                        className="input"
                        placeholder="License plate (optional)"
                        value={editForm.license_plate}
                        onChange={(e) => updateEditField("license_plate", e.target.value)}
                      />
                    </div>

                    <div className="row">
                      <input
                        className="input"
                        type="number"
                        placeholder="Sell price (optional)"
                        value={editForm.sell_price}
                        onChange={(e) => updateEditField("sell_price", e.target.value)}
                      />

                      <label className="checkRow" style={{ justifyContent: "flex-start" }}>
                        <input
                          type="checkbox"
                          checked={editForm.is_registered}
                          onChange={(e) =>
                            updateEditField("is_registered", e.target.checked)
                          }
                        />
                        Registered?
                      </label>
                    </div>

                    <select
                      className="select"
                      value={editForm.registration_book_location}
                      onChange={(e) =>
                        updateEditField("registration_book_location", e.target.value)
                      }
                    >
                      <option value="">Book location (optional)</option>
                      <option value="Office File 1">Office File 1</option>
                      <option value="Office File 2">Office File 2</option>
                      <option value="With Customer">With Customer</option>
                      <option value="Bank">Bank</option>
                      <option value="Agent">Agent</option>
                    </select>

                    <div className="row">
                      <button className="btn" type="submit">
                        Save Changes
                      </button>
                      <button
                        className="btn ghost"
                        type="button"
                        onClick={() => {
                          setEditingCar(null);
                          setEditErr("");
                          setEditMsg("");
                        }}
                      >
                        Cancel
                      </button>
                    </div>

                    {editForm.status === "SOLD" && (
                      <div className="hint">
                        Tip: When SOLD, set book location to <strong>With Customer</strong>.
                      </div>
                    )}
                  </form>
                </>
              )}
            </div>
          </div>

          {/* Inventory */}
          <div className="card" style={{ marginTop: 16 }}>
            <h2 style={{ marginTop: 0 }}>Inventory</h2>

            {loading ? (
              <p className="muted">Loading...</p>
            ) : cars.length === 0 ? (
              <p className="muted">No cars yet.</p>
            ) : (
              <ul className="list">
                {cars.map((c) => (
                  <li
                  key={c.id}
                  className="listItem"
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
                  >
                    <button
                    className="linkBtn"
                    onClick={() => {
                      setSelectedCar(c);
                      setSelectedCustomer(null);
                     }}
                    >
                      <strong>{c.stock_number}</strong> — {c.name}{" "}
                      <span className={pillClass(c.status)}>{c.status}</span>
                      </button>
                      <button
                      className="btn"
                      style={{ padding: "4px 10px", fontSize: "12px" }}
                      onClick={() => startEditCar(c)}
                      >
                        Edit
                        </button>
                        <button
                        className= "btn ghost"
                        style={{padding: "4px 10px", frontSizee: "12px"}}
                        onClick={() =>
                          deleteItem(`${API_BASE}/cars/${c.id}`, "Car deleted")
                        }
                        >
                          Delete
                        </button>

                        </li>
                      ))}
                      </ul>
                    )}

            {/* Car detail */}
            {selectedCar && (
              <div className="detail">
                <div className="detailTop">
                  <h3 style={{ margin: 0 }}>
                    {selectedCar.stock_number} — {selectedCar.name}
                  </h3>
                  <button
                    className="btn ghost small"
                    onClick={() => setSelectedCar(null)}
                  >
                    Close
                  </button>
                </div>

                <div className="detailGrid">
                  <div>
                    <div className="kv">
                      <span className="k">Status</span>
                      <span className="v">{selectedCar.status}</span>
                    </div>
                    <div className="kv">
                      <span className="k">Chassis</span>
                      <span className="v">{selectedCar.chassis_number}</span>
                    </div>
                    <div className="kv">
                      <span className="k">Plate</span>
                      <span className="v">{selectedCar.license_plate || "-"}</span>
                    </div>
                  </div>

                  <div>
                    <div className="kv">
                      <span className="k">Buy Price</span>
                      <span className="v">{selectedCar.buy_price}</span>
                    </div>
                    <div className="kv">
                      <span className="k">Sell Price</span>
                      <span className="v">{selectedCar.sell_price ?? "-"}</span>
                    </div>
                    <div className="kv">
                      <span className="k">Book</span>
                      <span className="v">
                        {selectedCar.registration_book_location || "-"}
                      </span>
                    </div>
                  </div>
                </div>

                <h4 style={{ marginTop: 14 }}>Sales history (for this car)</h4>
                <ul className="list">
                  {sales
                    .filter((s) => s.car_id === selectedCar.id)
                    .map((s) => (
                      <li key={s.id} className="listItem">
                        Sale #{s.id} — {s.currency} {s.sale_price} —{" "}
                        <span className={pillClass(displaySaleStatus(s))}>{displaySaleStatus(s)}</span>
                      </li>
                    ))}
                  {sales.filter((s) => s.car_id === selectedCar.id).length === 0 && (
                    <li className="muted">No sales yet.</li>
                  )}
                </ul>
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === "customers" && (
        <div className="cardGrid">
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Add Customer</h2>

            {custMsg && <p className="msgOk">{custMsg}</p>}
            {custErr && <p className="msgErr">{custErr}</p>}

            <form onSubmit={handleAddCustomer} className="form">
              <input
                className="input"
                placeholder="Full Name *"
                value={custForm.name}
                onChange={(e) => updateCustField("name", e.target.value)}
                required
              />
              <input
                className="input"
                placeholder="Phone *"
                value={custForm.phone}
                onChange={(e) => updateCustField("phone", e.target.value)}
                required
              />
              <input
                className="input"
                placeholder="ID Number *"
                value={custForm.id_number}
                onChange={(e) => updateCustField("id_number", e.target.value)}
                required
              />
              <input
                className="input"
                placeholder="Address *"
                value={custForm.address}
                onChange={(e) => updateCustField("address", e.target.value)}
                required
              />
              <button className="btn" type="submit">
                Add Customer
              </button>
            </form>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Customers</h2>

            {loading ? (
              <p className="muted">Loading...</p>
            ) : customers.length === 0 ? (
              <p className="muted">No customers yet.</p>
            ) : (
              <ul className="list">
                {customers.map((c) => (
                  <li key={c.id} className="listItem">
                    <button
                      className="linkBtn"
                      onClick={() => {
                        setSelectedCustomer(c);
                        setSelectedCar(null);
                      }}
                    >
                      <strong>{c.name}</strong> — {c.phone}{" "}
                      <span className="pill">{c.id_number}</span>
                    </button>
                    <button
                    className="btn ghost"
                    style={{ padding: "4px 10px", fontSize: "12px" }}
                    onClick={() =>
                      deleteItem(`${API_BASE}/customers/${c.id}`, "Customer deleted")
                    }
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {selectedCustomer && (
              <div className="detail">
                <div className="detailTop">
                  <h3 style={{ margin: 0 }}>{selectedCustomer.name}</h3>
                  <button
                    className="btn ghost small"
                    onClick={() => setSelectedCustomer(null)}
                  >
                    Close
                  </button>
                </div>

                <div className="detailGrid">
                  <div className="kv">
                    <span className="k">Phone</span>
                    <span className="v">{selectedCustomer.phone}</span>
                  </div>
                  <div className="kv">
                    <span className="k">ID</span>
                    <span className="v">{selectedCustomer.id_number}</span>
                  </div>
                  <div className="kv">
                    <span className="k">Address</span>
                    <span className="v">{selectedCustomer.address}</span>
                  </div>
                </div>

                <h4 style={{ marginTop: 14 }}>Sales (customer)</h4>
                <ul className="list">
                  {sales
                    .filter((s) => s.customer_id === selectedCustomer.id)
                    .map((s) => (
                      <li key={s.id} className="listItem">
                        Sale #{s.id} — {s.currency} {s.sale_price} —{" "}
                        <span className={pillClass(displaySaleStatus(s))}>{displaySaleStatus(s)}</span>
                      </li>
                    ))}
                  {sales.filter((s) => s.customer_id === selectedCustomer.id)
                    .length === 0 && <li className="muted">No sales yet.</li>}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "sales" && (
        <div className="cardGrid">
          <div className="card">
  <h2 style={{ marginTop: 0 }}>Add Payment</h2>

  {payMsg && <p className="msgOk">{payMsg}</p>}
  {payErr && <p className="msgErr">{payErr}</p>}

  <form onSubmit={handleAddPayment} className="form">
    <select
      className="select"
      value={payForm.sale_id}
      onChange={(e) => updatePayField("sale_id", e.target.value)}
      required
    >
      <option value="">Select Sale...</option>
      {sales.slice().reverse().map((s) => (
        <option key={s.id} value={s.id}>
          Sale #{s.id} — {s.currency} {s.sale_price} — Remaining: {s.currency} {remainingBalance(s)}
        </option>
      ))}
    </select>

    <input
      className="input"
      type="number"
      placeholder="Payment amount *"
      value={payForm.amount}
      onChange={(e) => updatePayField("amount", e.target.value)}
      required
    />

    <button className="btn" type="submit">Add Payment</button>
  </form>
</div>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Create Sale</h2>

            {saleMsg && <p className="msgOk">{saleMsg}</p>}
            {saleErr && <p className="msgErr">{saleErr}</p>}

            <form onSubmit={handleCreateSale} className="form">
              <select
                className="select"
                value={saleForm.customer_id}
                onChange={(e) => updateSaleField("customer_id", e.target.value)}
                required
              >
                <option value="">Select Customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.phone}
                  </option>
                ))}
              </select>

              <select
                className="select"
                value={saleForm.car_stock_number}
                onChange={(e) => updateSaleField("car_stock_number", e.target.value)}
                required
              >
                <option value="">Select Car...</option>
                {carsInStock.map((c) => (
                  <option key={c.id} value={c.stock_number}>
                    {c.stock_number} — {c.name} ({c.status})
                  </option>
                ))}
              </select>

              <div className="row">
                <select
                  className="select"
                  value={saleForm.sale_type}
                  onChange={(e) => updateSaleField("sale_type", e.target.value)}
                >
                  <option value="CASH">CASH</option>
                  <option value="CREDIT">CREDIT</option>
                  <option value="SWAP">SWAP</option>
                  <option value="TOP_UP">TOP_UP</option>
                </select>

                <select
                  className="select"
                  value={saleForm.currency}
                  onChange={(e) => updateSaleField("currency", e.target.value)}
                >
                  <option value="USD">USD</option>
                  <option value="ZIG">ZIG</option>
                  <option value="ZAR">ZAR</option>
                </select>
              </div>

              <input
                className="input"
                type="number"
                placeholder="Sale Price *"
                value={saleForm.sale_price}
                onChange={(e) => updateSaleField("sale_price", e.target.value)}
                required
              />

              <div className="row">
                <input
                  className="input"
                  type="number"
                  placeholder="Deposit (optional)"
                  value={saleForm.deposit}
                  onChange={(e) => updateSaleField("deposit", e.target.value)}
                />
                <input
                  className="input"
                  type="number"
                  placeholder="Swap Value (optional)"
                  value={saleForm.swap_value}
                  onChange={(e) => updateSaleField("swap_value", e.target.value)}
                />
              </div>

              <input
                className="input"
                type="date"
                value={saleForm.due_date}
                onChange={(e) => updateSaleField("due_date", e.target.value)}
              />

              <button className="btn" type="submit">
                Create Sale
              </button>

              <div className="hint">
                Note: SWAP / TOP_UP swap-car details will be added later (step 2).
              </div>
            </form>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Sales</h2>

            {loading ? (
              <p className="muted">Loading...</p>
            ) : sales.length === 0 ? (
              <p className="muted">No sales yet.</p>
            ) : (
              <ul className="list">
                {sales
                  .slice()
                  .reverse()
                  .map((s) => (
                    <li key={s.id} className="listItem">
                      <div>
                        <strong>Sale #{s.id}</strong> — {s.currency} {s.sale_price}{" "}
                        <span className={pillClass(displaySaleStatus(s))}>
                          {displaySaleStatus(s)}
                          {displaySaleStatus(s) === "PAID" && (
                            <> — Profit: {s.currency} {saleProfit(s)}</>
                          )}
                        </span>
                      <button
                      className="btn ghost"
                      style={{ padding: "4px 10px", fontSize: "12px" }}
                      onClick={() =>
                        deleteItem(`${API_BASE}/sales/${s.id}`, "Sale deleted")
                        }
                      >
                        Delete
                      </button>
                      <div  className = "small" style={{ margin:6}}>
                        Paid: {s.currency} {totalPaidForSale(s.id)} • Remaining:{" "}
                        <strong>
                          {s.currency} {remainingClamped(s)}
                        </strong>
                      </div>
                      </div>

                      <div className="muted" style={{ fontSize: 12 }}>
                        customer_id: {s.customer_id} • car_id: {s.car_id} • type:{" "}
                        {s.sale_type}
                      </div>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}