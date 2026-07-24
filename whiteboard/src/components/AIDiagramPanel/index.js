import { useContext, useState } from "react";
import { FaMagic } from "react-icons/fa";

import boardContext from "../../store/board-context";
import classes from "./index.module.css";

function AIDiagramPanel() {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const { generateDiagram } = useContext(boardContext);

  const handleGenerate = async () => {
    const value = prompt.trim();

    if (!value || loading) return;

    setLoading(true);
    setMessage("");

    try {
      await generateDiagram(value);
      setPrompt("");
      setMessage("Diagram added");
      window.setTimeout(() => setMessage(""), 3000);
    } catch (error) {
      setMessage(error.message || "AI diagram failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={classes.panel}>
      <div className={classes.label}>
        <FaMagic />
        AI diagram
      </div>
      <div className={classes.row}>
        <input
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              handleGenerate();
            }
          }}
          placeholder="Hospital workflow, food delivery flow, login architecture..."
        />
        <button type="button" onClick={handleGenerate} disabled={loading}>
          {loading ? "Thinking..." : "Generate"}
        </button>
      </div>
      {message && <p className={classes.message}>{message}</p>}
    </div>
  );
}

export default AIDiagramPanel;
