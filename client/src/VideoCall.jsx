import { useEffect, useRef, useState } from "react";

// 1-to-1 WebRTC call; Socket.IO only carries the signaling messages
export default function VideoCall({ socket }) {
  const [on, setOn] = useState(false);
  const [err, setErr] = useState("");
  const me = useRef(), other = useRef(), pc = useRef(), stream = useRef();
  const send = (d) => socket.emit("rtc", d);
  const connect = () => {
    pc.current?.close();
    const p = (pc.current = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] }));
    stream.current.getTracks().forEach((t) => p.addTrack(t, stream.current));
    p.onicecandidate = (e) => e.candidate && send({ ice: e.candidate });
    p.ontrack = (e) => { other.current.srcObject = e.streams[0]; };
    return p;
  };
  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null;
    pc.current?.close(); pc.current = null; setOn(false); send({ bye: true });
  };
  useEffect(() => {
    let queue = Promise.resolve();
    const handle = async (d) => {
      if (!stream.current) return;
      if (d.ready) { const p = connect(); await p.setLocalDescription(await p.createOffer()); send({ sdp: p.localDescription }); }
      else if (d.sdp?.type === "offer") { const p = connect(); await p.setRemoteDescription(d.sdp); await p.setLocalDescription(await p.createAnswer()); send({ sdp: p.localDescription }); }
      else if (d.sdp) await pc.current?.setRemoteDescription(d.sdp);
      else if (d.ice) await pc.current?.addIceCandidate(d.ice);
      else if (d.bye && other.current) other.current.srcObject = null;
    };
    const onRtc = (d) => { queue = queue.then(() => handle(d)).catch(() => setErr("Video connection failed")); };
    socket.on("rtc", onRtc);
    return () => { socket.off("rtc", onRtc); stream.current?.getTracks().forEach((t) => t.stop()); pc.current?.close(); };
  }, []);
  const start = async () => {
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      me.current.srcObject = stream.current; setOn(true); setErr(""); send({ ready: true });
    } catch { setErr("Allow camera and microphone access"); }
  };
  return (
    <div className="mb-3 space-y-2">
      <button className="w-full" onClick={on ? stop : start}>{on ? "Leave call" : "🎥 Join video call"}</button>
      <div className={on ? "space-y-2" : "hidden"}>
        <video ref={other} autoPlay playsInline className="w-full rounded-lg bg-black aspect-video" />
        <video ref={me} autoPlay playsInline muted className="w-2/5 rounded-lg bg-black" />
      </div>
      {err && <small className="text-red-400">{err}</small>}
    </div>
  );
}
