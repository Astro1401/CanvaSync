import { useContext, useEffect } from "react";
import { BrowserRouter, Route, Routes, useParams } from "react-router-dom";
import "./App.css";
import AIDiagramPanel from "./components/AIDiagramPanel";
import Board from "./components/Board";
import Canvases from "./components/Canvases";
import Login from "./components/Login";
import Profile from "./components/Profile";
import Register from "./components/Register";
import Sidebar from "./components/Sidebar";
import Toolbar from "./components/Toolbar";
import Toolbox from "./components/Toolbox";
import boardContext from "./store/board-context";
import BoardProvider from "./store/BoardProvider";
import ToolboxProvider from "./store/ToolboxProvider";

function WhiteboardPage({ showSidebar = true }) {
  const { id } = useParams();
  const { canvasError, setCanvasId } = useContext(boardContext);

  useEffect(() => {
    setCanvasId(id || "");
  }, [id, setCanvasId]);

  return (
    <>
      {showSidebar && <Sidebar />}
      <Toolbar />
      <Board />
      <Toolbox />
      <AIDiagramPanel />
      {canvasError && <div className="canvas-error">{canvasError}</div>}
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <BoardProvider>
        <ToolboxProvider>
          <Routes>
            <Route path="/" element={<WhiteboardPage />} />
            <Route path="/demo" element={<WhiteboardPage showSidebar={false} />} />
            <Route path="/canvases" element={<Canvases />} />
            <Route path="/:id" element={<WhiteboardPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/register" element={<Register />} />
          </Routes>
        </ToolboxProvider>
      </BoardProvider>
    </BrowserRouter>
  );
}

export default App;
