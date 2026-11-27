import { useState } from "react";
import { Link } from "react-router-dom";
import api, { getStoredUser } from "../api";

// Gate: look up a car by its QR ID, then record it driving in or out.
// In the real system the scanner at the gate does this automatically; the demo
// shows it as a "Gate simulator" so visitors can trigger it themselves.
export default function GatePage() {
  const [user] = useState(getStoredUser);
  const [qrId, setQrId] = useState("");
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  if (!user) {
    return (
      <div className="page-card">
        <h1 className="page-title">Gate</h1>
        <p className="page-description">
          Please <Link to="/login">log in</Link> with a guard account.
        </p>
      </div>
    );
  }
  if (user.role !== "guard" && user.role !== "admin") {
    return (
      <div className="page-card">
        <h1 className="page-title">Gate</h1>
        <p className="status-message error">❌ Only gate guards can use this page.</p>
      </div>
    );
  }

  const lookUp = async (id) => {
    const clean = String(id).trim();
    if (!clean) return;
    setStatus(null);
    setResult(null);
    setBusy(true);
    try {
      const res = await api.get(`/api/gate-scan/${encodeURIComponent(clean)}`);
      setResult({ ...res.data, qrId: clean });
    } catch (err) {
      setStatus({ ok: false, text: err.response?.data?.message || "Car not found." });
    } finally {
      setBusy(false);
    }
  };

  const record = async () => {
    setBusy(true);
    setStatus(null);
    try {
      if (result.status === "entering") {
        await api.post(`/api/start-session/${encodeURIComponent(result.qrId)}`);
        setStatus({ ok: true, text: `${result.car.plateNumber} drove in: parking session started.` });
      } else {
        const res = await api.put(`/api/end-session/${encodeURIComponent(result.qrId)}`);
        const s = res.data.data;
        setStatus({
          ok: true,
          text: `${result.car.plateNumber} drove out after ${s.durationMinutes} min: session closed, fee ${s.fee} EGP.`,
        });
      }
      setResult(null);
      setQrId("");
    } catch (err) {
      setStatus({ ok: false, text: err.response?.data?.message || "Could not record this." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-card">
      <h1 className="page-title">{user.isDemo ? "Gate simulator" : "Gate"}</h1>
      {user.isDemo ? (
        <p className="page-description">
          In the real system, the scanner at the gate does this automatically when a car drives in or
          out. Here you can trigger it yourself: pick a car and watch the parking session start, or
          end with its fee calculated.
        </p>
      ) : (
        <p className="page-description">
          Scan or type the QR ID on a car&apos;s sticker to record it driving in or out. Driving out
          closes the parking session and calculates the fee.
        </p>
      )}

      {user.isDemo && (
        <div className="demo-hint">
          Demo cars:{" "}
          {[
            ["QRDEMO02", "parked now"],
            ["QRDEMO03", "outside"],
            ["QRDEMO01", "the demo driver's car"],
          ].map(([id, label]) => (
            <button key={id} type="button" className="btn btn-ghost demo-chip" onClick={() => { setQrId(id); lookUp(id); }}>
              {id} ({label})
            </button>
          ))}
        </div>
      )}

      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          lookUp(qrId);
        }}
      >
        <div className="form-group">
          <label htmlFor="qrId">QR ID</label>
          <input id="qrId" className="input" value={qrId} onChange={(e) => setQrId(e.target.value)} placeholder="QR..." />
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          Look up car
        </button>
      </form>

      {result && (
        <div className="session-card" style={{ marginTop: "1rem" }}>
          <div className="card-row">
            <span className="card-label">Car</span>
            <span className="card-value">
              {result.car.carBrand} {result.car.carModel} ({result.car.carColor})
            </span>
          </div>
          <div className="card-row">
            <span className="card-label">Plate</span>
            <span className="card-value">{result.car.plateNumber}</span>
          </div>
          <div className="card-row">
            <span className="card-label">Status</span>
            <span className="card-value">
              {result.status === "entering"
                ? "Outside: arriving"
                : `Parked since ${new Date(result.data.startTime).toLocaleString()}`}
            </span>
          </div>
          <button className="btn btn-primary" style={{ marginTop: "0.6rem" }} onClick={record} disabled={busy}>
            {result.status === "entering" ? "Car drives in" : "Car drives out"}
          </button>
        </div>
      )}

      {status && (
        <p className={"status-message " + (status.ok ? "success" : "error")}>
          {status.ok ? "✅ " : "❌ "}
          {status.text}
        </p>
      )}
    </div>
  );
}
