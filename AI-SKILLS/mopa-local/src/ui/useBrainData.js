import { useCallback, useEffect, useState } from "react";

export function useBrainData() {
  const [brain, setBrain] = useState(null);
  const [error, setError] = useState("");
  const [streamStatus, setStreamStatus] = useState("connecting");

  const refreshBrain = useCallback(async () => {
    try {
      const response = await fetch("/api/brain", { cache: "no-store" });
      if (!response.ok) throw new Error(`Brain API returned ${response.status}`);
      const data = await response.json();
      setBrain(data);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }, []);

  useEffect(() => {
    void refreshBrain();
    const stream = new EventSource("/api/events");
    let refreshTimer;
    stream.onopen = () => setStreamStatus("live");
    stream.onerror = () => setStreamStatus("reconnecting");
    stream.onmessage = (message) => {
      try {
        const event = JSON.parse(message.data);
        if (event.type !== "stream_ready") {
          clearTimeout(refreshTimer);
          refreshTimer = setTimeout(() => void refreshBrain(), 120);
        }
      } catch {
        setError("Received an invalid live-event message from the local dashboard server.");
      }
    };
    const fallbackRefresh = setInterval(() => void refreshBrain(), 12000);
    return () => {
      clearTimeout(refreshTimer);
      clearInterval(fallbackRefresh);
      stream.close();
    };
  }, [refreshBrain]);

  return { brain, error, streamStatus, refreshBrain };
}
