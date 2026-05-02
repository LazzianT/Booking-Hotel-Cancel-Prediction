import Form from "./components/Form";

function App() {
  return (
    <div className="min-h-screen overflow-hidden bg-[#E6F0FA] text-slate-950">
      <div className="absolute inset-0 -z-0 bg-[radial-gradient(circle_at_top_left,_rgba(126,179,255,0.42),_transparent_34%),radial-gradient(circle_at_85%_15%,_rgba(255,255,255,0.8),_transparent_30%),linear-gradient(135deg,_#E6F0FA_0%,_#DCEBFF_48%,_#F7FBFF_100%)]" />
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-8 sm:px-6 lg:px-8">
        <Form />
      </div>
    </div>
  );
}

export default App;
