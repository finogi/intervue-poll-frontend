import { io } from "socket.io-client";
import { useEffect, useState } from "react";
import "./App.css";

const socket = io("https://intervue-poll-backend-nfmu.onrender.com");


function App() {
  const [role, setRole] = useState(null);

  const [studentName, setStudentName] = useState("");
  const [nameConfirmed, setNameConfirmed] = useState(false);

  const [poll, setPoll] = useState(null);
  const [remainingTime, setRemainingTime] = useState(0);
  const [hasVoted, setHasVoted] = useState(false);

  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState("");

  
  const [showHistory, setShowHistory] = useState(false);
  const [pollHistory, setPollHistory] = useState([]);

  
  useEffect(() => {
    socket.on("poll_update", (data) => {
      setPoll(data);

      
      if (data?.status === "ACTIVE") {
        setHasVoted(false);
      }

      if (data?.remainingTime !== undefined) {
        setRemainingTime(data.remainingTime);
      }
    });

    socket.on("poll_ended", (data) => {
      setPoll(data);
      setRemainingTime(0);
      setHasVoted(true);
    });

    return () => {
      socket.off("poll_update");
      socket.off("poll_ended");
    };
  }, []);

  // timer
  useEffect(() => {
    if (remainingTime <= 0) return;

    const interval = setInterval(() => {
      setRemainingTime((t) => Math.max(t - 1, 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [remainingTime]);

  
  const fetchPollHistory = async () => {
    const res = await fetch("http://localhost:5000/poll/history");
    const data = await res.json();
    setPollHistory(data);
  };

  
  const createPoll = () => {
    if (!question || !options) return;

    socket.emit("create_poll", {
      question,
      options: options.split(","),
      duration: 60,
    });

    setQuestion("");
    setOptions("");
  };

  
  const vote = (index) => {
    if (hasVoted || poll?.status !== "ACTIVE") return;

    socket.emit("vote", {
      optionIndex: index,
      studentName,
    });

    setHasVoted(true);
  };

  const totalVotes =
    poll?.options.reduce((sum, opt) => sum + opt.votes, 0) || 0;

  
  if (!role) {
    return (
      <div className="container">
        <h2>Select Role</h2>
        <button onClick={() => setRole("teacher")}>Teacher</button>
        <br /><br />
        <button onClick={() => setRole("student")}>Student</button>
      </div>
    );
  }

  
  if (role === "student" && !nameConfirmed) {
    return (
      <div className="container">
        <h2>Enter your name</h2>

        <input
          placeholder="Your name"
          value={studentName}
          onChange={(e) => setStudentName(e.target.value)}
        />

        <button
          onClick={() => studentName.trim() && setNameConfirmed(true)}
        >
          Continue
        </button>

        <br /><br />
        <button onClick={() => setRole(null)}>⬅ Back</button>
      </div>
    );
  }

  
  return (
    <div className="container">
      <button
        onClick={() => {
          setRole(null);
          setStudentName("");
          setNameConfirmed(false);
          setHasVoted(false);
          setShowHistory(false);
        }}
      >
        ⬅ Back
      </button>

      <h2>
        {role === "teacher"
          ? "Teacher Panel"
          : `Student Panel (${studentName})`}
      </h2>

      {/* ===== TEACHER CONTROLS ===== */}
      {role === "teacher" && (
        <>
          <input
            placeholder="Enter poll question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />

          <input
            placeholder="Options (comma separated)"
            value={options}
            onChange={(e) => setOptions(e.target.value)}
          />

          <button onClick={createPoll}>Create Poll</button>

          <button
            style={{ marginTop: "10px", background: "#10b981" }}
            onClick={() => {
              if (!showHistory) fetchPollHistory();
              setShowHistory(!showHistory);
            }}
          >
            {showHistory ? "Hide Poll History" : "View Poll History"}
          </button>
        </>
      )}

      {/* ===== POLL HISTORY VIEW ===== */}
      {role === "teacher" && showHistory && (
        <>
          <hr />
          <h3>📜 Poll History</h3>

          {pollHistory.length === 0 && <p>No polls conducted yet.</p>}

          {pollHistory.map((h, idx) => {
            const total =
              h.options.reduce((sum, o) => sum + o.votes, 0) || 0;

            return (
              <div key={idx} style={{ marginBottom: "20px" }}>
                <strong>{h.question}</strong>

                {h.options.map((o, i) => {
                  const pct =
                    total === 0
                      ? 0
                      : Math.round((o.votes / total) * 100);

                  return (
                    <div key={i} style={{ marginTop: "6px" }}>
                      {String.fromCharCode(65 + i)}. {o.text} — {o.votes} votes
                      <div className="progress-bar">
                        <div
                          className="progress-fill"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                <hr />
              </div>
            );
          })}
        </>
      )}

      {/* ===== LIVE POLL VIEW ===== */}
      {poll && (
        <>
          <hr />
          <h3>{poll.question}</h3>

          {poll.status === "ACTIVE" && (
            <p>⏳ Time left: {remainingTime}s</p>
          )}

          {/* STUDENT WAITING MESSAGE */}
          {role === "student" && hasVoted ? (
            <p style={{ marginTop: "20px", color: "#6b7280" }}>
              ⏳ Waiting for the teacher to ask another question…
            </p>
          ) : (
            poll.options.map((opt, i) => {
              const percentage =
                totalVotes === 0
                  ? 0
                  : Math.round((opt.votes / totalVotes) * 100);

              return (
                <div key={i} style={{ marginBottom: "15px" }}>
                  <div className="option">
                    <button
                      disabled={
                        role === "teacher" ||
                        hasVoted ||
                        poll.status !== "ACTIVE"
                      }
                      onClick={() => vote(i)}
                    >
                      {String.fromCharCode(65 + i)}. {opt.text}
                    </button>
                    <span>{percentage}%</span>
                  </div>

                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </>
      )}
    </div>
  );
}

export default App;
