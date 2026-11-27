import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { saveUser } from "../api";

// "Try the demo": logs into a shared sample account, no sign-up needed.
export default function DemoButtons() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");

  const start = async (role) => {
    setError("");
    setLoading(role);
    try {
      const res = await api.post("/api/auth/demo", { role });
      saveUser(res.data.user, res.data.token);
      navigate(role === "guard" ? "/gate" : "/dashboard");
    } catch (err) {
      setError(err.response?.data?.error || "Could not start the demo. Please try again.");
    } finally {
      setLoading("");
    }
  };

  return (
    <div className="demo-box">
      <div className="demo-box-title">Just looking around?</div>
      <p className="demo-box-text">
        Try the demo with sample data, no account needed. See a driver&apos;s sessions and
        payments, or simulate cars driving in and out of the gate.
      </p>
      <div className="demo-box-buttons">
        <button type="button" className="btn btn-primary" onClick={() => start("driver")} disabled={!!loading}>
          {loading === "driver" ? "Starting..." : "Try the demo (driver)"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => start("guard")} disabled={!!loading}>
          {loading === "guard" ? "Starting..." : "Simulate the gate"}
        </button>
      </div>
      {error && <p className="status-message error">❌ {error}</p>}
    </div>
  );
}
