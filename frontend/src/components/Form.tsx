import { useEffect, useMemo, useState } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useTransform,
} from "framer-motion";
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  PredictionRequest,
  PredictionResponse,
} from "../types/prediction";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000"
).replace(/\/$/, "");

type RiskTone = {
  badge: string;
  bar: string;
  chart: string;
  glow: string;
  label: string;
};

type FormState = {
  [Key in keyof PredictionRequest]: number | "";
};

const inputFields: Array<{
  name: keyof PredictionRequest;
  label: string;
  helper: string;
  min?: number;
  step?: number;
}> = [
  {
    name: "lead_time",
    label: "Jarak pemesanan",
    helper: "Hari sebelum kedatangan",
    min: 0,
  },
  {
    name: "adr",
    label: "Tarif rata-rata harian",
    helper: "Nilai harga kamar",
    min: 0,
    step: 0.01,
  },
  {
    name: "total_guests",
    label: "Jumlah tamu",
    helper: "Total tamu menginap",
    min: 0,
  },
  {
    name: "total_nights",
    label: "Jumlah malam",
    helper: "Total durasi menginap",
    min: 0,
  },
  {
    name: "previous_cancellations",
    label: "Pembatalan sebelumnya",
    helper: "Riwayat tamu",
    min: 0,
  },
  {
    name: "booking_changes",
    label: "Perubahan pemesanan",
    helper: "Jumlah perubahan",
    min: 0,
  },
  {
    name: "previous_bookings_not_canceled",
    label: "Pemesanan berhasil sebelumnya",
    helper: "Tidak pernah dibatalkan",
    min: 0,
  },
];

const riskTones: Record<string, RiskTone> = {
  low: {
    badge: "border-[#4CAF50]/25 bg-[#4CAF50]/10 text-[#2E7D32]",
    bar: "from-[#4CAF50] to-[#66BB6A]",
    chart: "#4CAF50",
    glow: "shadow-[#4CAF50]/18",
    label: "Risiko rendah",
  },
  medium: {
    badge: "border-[#FFA726]/30 bg-[#FFA726]/12 text-[#B86200]",
    bar: "from-[#FFA726] to-[#FFB74D]",
    chart: "#FFA726",
    glow: "shadow-[#FFA726]/18",
    label: "Risiko sedang",
  },
  high: {
    badge: "border-[#EF5350]/30 bg-[#EF5350]/10 text-[#C62828]",
    bar: "from-[#EF5350] to-[#F87171]",
    chart: "#EF5350",
    glow: "shadow-[#EF5350]/18",
    label: "Risiko tinggi",
  },
};

const predictionLabels: Record<string, string> = {
  cancel: "Kemungkinan batal",
  "not cancel": "Kemungkinan batal rendah",
};

const inputClass =
  "h-12 w-full rounded-2xl border border-[#BFD7F5] bg-white/75 px-4 text-slate-950 outline-none shadow-sm shadow-blue-100/50 transition duration-200 ease-in-out placeholder:text-slate-400 focus:border-[#6EA8FE] focus:bg-white focus:shadow-[0_0_0_4px_rgba(110,168,254,0.20)]";

function probabilityValue(value: number) {
  return Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
}

function numberValue(value: number | "") {
  return value === "" ? 0 : value;
}

function getDerivedFormValues(form: FormState) {
  const leadTime = numberValue(form.lead_time);
  const previousCancellations = numberValue(form.previous_cancellations);

  return {
    is_frequent_canceler: previousCancellations > 5 ? 1 : 0,
    is_high_lead: leadTime >= 30 ? 1 : 0,
    is_repeated_guest: 0,
  };
}

function impactColor(value: number) {
  if (value >= 70) return "#EF5350";
  if (value >= 40) return "#FFA726";
  return "#4CAF50";
}

function getFeatureInfluence(form: FormState) {
  const leadTime = numberValue(form.lead_time);
  const previousCancellations = numberValue(form.previous_cancellations);
  const bookingChanges = numberValue(form.booking_changes);
  const previousKept = numberValue(form.previous_bookings_not_canceled);
  const totalNights = numberValue(form.total_nights);
  const derived = getDerivedFormValues(form);

  return [
    {
      description:
        "Semakin jauh jarak pemesanan, semakin besar peluang perubahan rencana.",
      feature: "lead_time",
      label: "Jarak pemesanan",
      value: probabilityValue((leadTime / 180) * 100),
    },
    {
      description:
        "Riwayat pembatalan adalah sinyal kuat terhadap pembatalan berikutnya.",
      feature: "previous_cancellations",
      label: "Pembatalan sebelumnya",
      value: probabilityValue(previousCancellations * 34),
    },
    {
      description:
        "Perubahan booking dapat menandakan ketidakpastian rencana tamu.",
      feature: "booking_changes",
      label: "Perubahan pemesanan",
      value: probabilityValue(bookingChanges * 22),
    },
    {
      description:
        "Booking jauh hari memberi kontribusi tambahan pada risiko pembatalan.",
      feature: "is_high_lead",
      label: "Booking jauh hari",
      value: derived.is_high_lead === 1 ? 62 : 12,
    },
    {
      description:
        "Tamu dengan riwayat menginap sukses cenderung lebih stabil.",
      feature: "previous_bookings_not_canceled",
      label: "Riwayat berhasil",
      value: probabilityValue(55 - previousKept * 12),
    },
    {
      description:
        "Durasi menginap panjang bisa meningkatkan sensitivitas terhadap perubahan.",
      feature: "total_nights",
      label: "Jumlah malam",
      value: probabilityValue(totalNights * 9),
    },
  ]
    .map((item) => ({
      ...item,
      fill: impactColor(item.value),
      value: Math.round(item.value),
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);
}

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    currency: "IDR",
    maximumFractionDigits: 0,
    style: "currency",
  }).format(value);
}

function toPredictionRequest(form: FormState): PredictionRequest {
  return {
    ...Object.fromEntries(
      Object.entries(form).map(([key, value]) => [
        key,
        value === "" ? 0 : value,
      ]),
    ),
    ...getDerivedFormValues(form),
  } as PredictionRequest;
}

function AnimatedPercent({ value }: { value: number }) {
  const count = useMotionValue(0);
  const rounded = useTransform(count, (latest) => `${latest.toFixed(1)}%`);

  useEffect(() => {
    const controls = animate(count, probabilityValue(value), {
      duration: 0.8,
      ease: "easeOut",
    });

    return controls.stop;
  }, [count, value]);

  return <motion.span>{rounded}</motion.span>;
}

function AnalyticsCharts({
  features,
  probability,
  riskTone,
}: {
  features: ReturnType<typeof getFeatureInfluence>;
  probability: number;
  riskTone: RiskTone;
}) {
  const gaugeData = [
    { name: "Probabilitas", value: probability },
    { name: "Sisa", value: 100 - probability },
  ];
  const topFeatures = features.slice(0, 3);

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-white/85 bg-white/90 p-5 shadow-2xl shadow-blue-200/45 backdrop-blur sm:p-6"
      initial={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.35, delay: 0.08, ease: "easeOut" }}
    >
      <div className="mb-5">
        <p className="text-sm font-medium uppercase tracking-[0.16em] text-[#6EA8C9]">
          Analitik prediksi
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#102A43]">
          Visualisasi keyakinan model
        </h2>
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-2xl border border-[#DCEBFF] bg-[#F7FBFF] p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-[#334E68]">
              Gauge probabilitas
            </p>
            <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#486581] shadow-sm">
              0-100%
            </span>
          </div>
          <div className="relative h-44">
            <ResponsiveContainer height="100%" width="100%">
              <PieChart>
                <Pie
                  cx="50%"
                  cy="76%"
                  data={gaugeData}
                  dataKey="value"
                  endAngle={0}
                  innerRadius="70%"
                  outerRadius="94%"
                  startAngle={180}
                >
                  <Cell fill={riskTone.chart} />
                  <Cell fill="#DCEBFF" />
                </Pie>
                <Tooltip
                  formatter={(value, name) => [
                    `${Number(value).toFixed(1)}%`,
                    name,
                  ]}
                  wrapperStyle={{ outline: "none" }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-x-0 bottom-4 text-center">
              <p className="text-3xl font-semibold tracking-tight text-[#102A43]">
                <AnimatedPercent value={probability} />
              </p>
              <p className="mt-1 text-xs font-medium uppercase tracking-[0.14em] text-[#7B93AB]">
                Confidence
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#DCEBFF] bg-[#F7FBFF] p-4">
          <div className="mb-3">
            <p className="text-sm font-semibold text-[#334E68]">
              Pengaruh fitur
            </p>
            <p className="mt-1 text-xs leading-5 text-[#627D98]">
              Skor estimasi berdasarkan input yang paling berkontribusi pada
              hasil.
            </p>
          </div>
          <div className="h-64">
            <ResponsiveContainer height="100%" width="100%">
              <BarChart
                data={features}
                layout="vertical"
                margin={{ bottom: 8, left: 8, right: 34, top: 4 }}
              >
                <XAxis
                  axisLine={false}
                  domain={[0, 100]}
                  tick={{ fill: "#7B93AB", fontSize: 12 }}
                  tickLine={false}
                  type="number"
                />
                <YAxis
                  axisLine={false}
                  dataKey="label"
                  tick={{ fill: "#334E68", fontSize: 12 }}
                  tickLine={false}
                  type="category"
                  width={118}
                />
                <Tooltip
                  cursor={{ fill: "rgba(110,168,254,0.12)" }}
                  formatter={(value, _name, item) => [
                    `${value}%`,
                    item.payload.description,
                  ]}
                  labelFormatter={(label) => `Fitur: ${label}`}
                  wrapperStyle={{ outline: "none" }}
                />
                <Bar
                  animationDuration={750}
                  dataKey="value"
                  radius={[0, 10, 10, 0]}
                >
                  {features.map((entry) => (
                    <Cell fill={entry.fill} key={entry.feature} />
                  ))}
                  <LabelList
                    dataKey="value"
                    formatter={(value) => `${Number(value ?? 0)}%`}
                    position="right"
                    style={{ fill: "#334E68", fontSize: 12, fontWeight: 700 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-[#DCEBFF] bg-white/80 p-4">
        <p className="text-sm font-semibold text-[#334E68]">
          Fitur paling berdampak
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {topFeatures.map((feature) => (
            <span
              className="rounded-full border border-[#DCEBFF] bg-[#E6F0FA] px-3 py-1.5 text-xs font-semibold text-[#334E68]"
              key={feature.feature}
              title={feature.description}
            >
              {feature.label}: {feature.value}%
            </span>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

export default function Form() {
  const [form, setForm] = useState<FormState>({
    lead_time: "",
    adr: "",
    total_guests: "",
    total_nights: "",
    previous_cancellations: "",
    booking_changes: "",
    previous_bookings_not_canceled: "",
    is_repeated_guest: 0,
    is_high_lead: 0,
    is_frequent_canceler: 0,
    "deposit_type_No Deposit": 1,
  });

  const [result, setResult] = useState<PredictionResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const selectedRisk = useMemo(() => {
    const key = result?.risk_level?.toLowerCase() ?? "low";
    return riskTones[key] ?? riskTones.low;
  }, [result]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;

    setForm({
      ...form,
      [e.target.name]: value === "" ? "" : Number(value),
    });
  };

  const handleCurrencyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value.replace(/\D/g, "");

    setForm({
      ...form,
      adr: rawValue === "" ? "" : Number(rawValue),
    });
  };

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setForm({
      ...form,
      [e.target.name]: Number(e.target.value),
    });
  };

  const predict = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const res = await fetch(`${API_BASE_URL}/predict`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(toPredictionRequest(form)),
      });

      if (!res.ok) {
        throw new Error("Layanan prediksi belum merespons.");
      }

      const data: PredictionResponse = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setIsLoading(false);
    }
  };

  const probability = probabilityValue(result?.probability ?? 0);
  const featureInfluence = useMemo(() => getFeatureInfluence(form), [form]);

  return (
    <motion.main
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-1 flex-col items-center justify-center py-5 sm:py-10"
      initial={{ opacity: 0, y: 14 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
    >
      <div className="w-full max-w-6xl">
        <header className="mx-auto mb-8 max-w-3xl text-center sm:mb-10">
          <div className="mb-4 inline-flex items-center rounded-full border border-white/70 bg-white/75 px-3 py-1 text-sm font-medium text-[#336B9C] shadow-sm shadow-blue-200/60 backdrop-blur">
            Dashboard analisis hotel
          </div>
          <h1 className="text-balance text-4xl font-semibold tracking-tight text-[#102A43] sm:text-5xl lg:text-6xl">
            Prediksi risiko pembatalan booking dengan lebih percaya diri.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-[#486581] sm:text-lg">
            Analisis data reservasi, lihat probabilitas pembatalan, dan
            klasifikasikan risiko sebelum berdampak pada perencanaan okupansi.
          </p>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.65fr)]">
          <motion.form
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-white/80 bg-white/90 p-5 shadow-2xl shadow-blue-200/50 backdrop-blur sm:p-6 lg:p-8"
            initial={{ opacity: 0, y: 18 }}
            onSubmit={predict}
            transition={{ duration: 0.55, delay: 0.08, ease: "easeOut" }}
          >
            <div className="mb-6 flex flex-col justify-between gap-3 border-b border-[#DCEBFF] pb-5 sm:flex-row sm:items-end">
              <div>
                <p className="text-sm font-medium uppercase tracking-[0.16em] text-[#6EA8C9]">
                  Data reservasi
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#102A43]">
                  Profil pemesanan
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-6 text-[#627D98]">
                Masukkan detail pemesanan, lalu sistem akan menghitung estimasi
                risiko pembatalan.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {inputFields.map((field) => (
                <label className="block" key={field.name}>
                  <span className="mb-2 block text-sm font-medium text-[#334E68]">
                    {field.label}
                  </span>
                  {field.name === "adr" ? (
                    <input
                      className={inputClass}
                      inputMode="numeric"
                      name={field.name}
                      onChange={handleCurrencyChange}
                      placeholder="Rp0"
                      type="text"
                      value={form.adr === "" ? "" : formatRupiah(form.adr)}
                    />
                  ) : (
                    <input
                      className={inputClass}
                      min={field.min}
                      name={field.name}
                      onChange={handleChange}
                      step={field.step ?? 1}
                      type="number"
                      value={form[field.name]}
                    />
                  )}
                  <span className="mt-1.5 block text-xs text-[#7B93AB]">
                    {field.helper}
                  </span>
                </label>
              ))}
            </div>

            <label className="mt-5 block">
              <span className="mb-2 block text-sm font-medium text-[#334E68]">
                Jenis deposit
              </span>
              <select
                className={inputClass}
                name="deposit_type_No Deposit"
                onChange={handleSelectChange}
                value={form["deposit_type_No Deposit"]}
              >
                <option value={1}>Tanpa deposit</option>
                <option value={0}>Menggunakan deposit</option>
              </select>
            </label>

            <AnimatePresence>
              {error && (
                <motion.p
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                  exit={{ opacity: 0, y: -8 }}
                  initial={{ opacity: 0, y: -8 }}
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <motion.button
              className="mt-6 inline-flex h-12 w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-[#7DB8FF] to-[#4F8FEF] px-6 text-sm font-semibold text-white shadow-lg shadow-blue-400/30 transition duration-200 ease-in-out hover:from-[#6EA8FE] hover:to-[#357DE2] hover:shadow-xl hover:shadow-blue-500/35 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-400 disabled:shadow-none sm:w-auto"
              disabled={isLoading}
              type="submit"
              whileHover={!isLoading ? { scale: 1.03 } : undefined}
              whileTap={!isLoading ? { scale: 0.97 } : undefined}
            >
              {isLoading && (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              )}
              {isLoading ? "Memproses..." : "Prediksi"}
            </motion.button>
          </motion.form>

          <section className="space-y-6">
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border border-white/80 bg-white/85 p-6 shadow-xl shadow-blue-200/45 backdrop-blur"
              initial={{ opacity: 0, y: 18 }}
              transition={{ duration: 0.55, delay: 0.16, ease: "easeOut" }}
            >
              <p className="text-sm font-medium uppercase tracking-[0.16em] text-[#6EA8C9]">
                Hasil model
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#102A43]">
                Prediksi pembatalan
              </h2>
              <p className="mt-3 text-sm leading-6 text-[#627D98]">
                Hasil prediksi akan muncul di sini bersama probabilitas dan
                tingkat risikonya.
              </p>
            </motion.div>

            <AnimatePresence mode="wait">
              {result ? (
                <motion.div
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                  exit={{ opacity: 0, y: 12 }}
                  initial={{ opacity: 0, y: 26 }}
                  key={`${result.prediction}-${result.probability}-${result.risk_level}`}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                >
                  <div
                    className={`rounded-2xl border border-white/85 bg-white p-6 shadow-2xl ${selectedRisk.glow}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-[#627D98]">
                          Prediksi
                        </p>
                        <p className="mt-1 text-3xl font-semibold tracking-tight text-[#102A43]">
                          {predictionLabels[result.prediction.toLowerCase()] ??
                            result.prediction}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-3 py-1 text-sm font-semibold ${selectedRisk.badge}`}
                      >
                        {selectedRisk.label}
                      </span>
                    </div>

                    <div className="mt-7">
                      <div className="mb-3 flex items-end justify-between">
                        <span className="text-sm font-medium text-[#627D98]">
                          Probabilitas pembatalan
                        </span>
                        <span className="text-2xl font-semibold tracking-tight text-[#102A43]">
                          <AnimatedPercent value={probability} />
                        </span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-[#DCEBFF]">
                        <motion.div
                          animate={{ width: `${probability}%` }}
                          className={`h-full rounded-full bg-gradient-to-r ${selectedRisk.bar}`}
                          initial={{ width: 0 }}
                          transition={{ duration: 0.85, ease: "easeOut" }}
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  animate={{ opacity: 1 }}
                  className="rounded-2xl border border-dashed border-[#AFCDF0] bg-white/65 p-6 text-sm leading-6 text-[#627D98] shadow-lg shadow-blue-100/40"
                  exit={{ opacity: 0 }}
                  initial={{ opacity: 0 }}
                  key="empty"
                >
                  Jalankan prediksi untuk melihat hasil booking, probabilitas,
                  dan tingkat risiko.
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </div>

        <AnimatePresence>
          {result && (
            <motion.section
              animate={{ opacity: 1, y: 0 }}
              className="mt-6"
              exit={{ opacity: 0, y: 12 }}
              initial={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
            >
              <AnalyticsCharts
                features={featureInfluence}
                probability={probability}
                riskTone={selectedRisk}
              />
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </motion.main>
  );
}
