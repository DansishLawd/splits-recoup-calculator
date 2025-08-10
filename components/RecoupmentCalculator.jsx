"use client";
import React, { useMemo, useState } from "react";
import { Download, Info } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  Legend,
  CartesianGrid,
} from "recharts";

// Helpers
const fmtMoney = (n) => {
  const x = Number(n) || 0;
  if (!isFinite(x)) return "$0";
  if (Math.abs(x) < 1000)
    return x.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
  if (Math.abs(x) < 1_000_000)
    return (x / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 }) + "k";
  return (x / 1_000_000).toLocaleString(undefined, { maximumFractionDigits: 2 }) + "M";
};
const fmtNum = (n) => (Number.isFinite(n) ? Number(n).toLocaleString() : "0");
const clampPct = (v) => Math.max(0, Math.min(100, Number(v) || 0));
const toRate = (pct) => clampPct(pct) / 100;

function Section({ title, children, right }) {
  return (
    <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-zinc-100 text-lg font-semibold">{title}</h2>
        {right}
      </div>
      {children}
    </div>
  );
}

function LabeledInput({ label, value, onChange, step = "any", min, max, type = "number", suffix, hint }) {
  return (
    <label className="block space-y-1">
      <div className="flex items-center gap-2 text-sm text-zinc-300">
        <span>{label}</span>
        {hint && (
          <span title={hint} className="inline-flex items-center text-zinc-400">
            <Info size={14} />
          </span>
        )}
      </div>
      <div className="relative">
        <input
          type={type}
          value={value}
          step={step}
          min={min}
          max={max}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-600"
        />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm">{suffix}</span>}
      </div>
    </label>
  );
}

function Stat({ label, value, sub }) {
  return (
    <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800 p-4">
      <div className="text-xs uppercase tracking-wide text-zinc-400">{label}</div>
      <div className="text-2xl font-semibold text-zinc-100 mt-1">{value}</div>
      {sub && <div className="text-xs text-zinc-400 mt-1">{sub}</div>}
    </div>
  );
}

export default function RecoupmentCalculator() {
  // Defaults
  const [perStreamNet, setPerStreamNet] = useState(0.0038);
  const [streams, setStreams] = useState(1000000);
  const [otherIncome, setOtherIncome] = useState(0);
  const [distPct, setDistPct] = useState(0);
  const [budget, setBudget] = useState(1500);
  const [advance, setAdvance] = useState(0);
  const [artistPct, setArtistPct] = useState(50);

  const [producerPct, setProducerPct] = useState(0);
  const [producerOffTop, setProducerOffTop] = useState(true);

  // Publishing
  const [pubRate, setPubRate] = useState(0.0007);
  const [pubAdminPct, setPubAdminPct] = useState(15);
  const [w1, setW1] = useState(40);
  const [w2, setW2] = useState(40);
  const [w3, setW3] = useState(20);
  const [w4, setW4] = useState(0);
  const [artistWriterIdx, setArtistWriterIdx] = useState(0);
  const [labelWriterIdx, setLabelWriterIdx] = useState(1);
  const [publisherOwner, setPublisherOwner] = useState("artist"); // 'artist' | 'label'

  const rates = {
    dist: toRate(distPct),
    artist: toRate(artistPct),
    label: 1 - toRate(artistPct),
    producer: toRate(producerPct),
    pubAdmin: toRate(pubAdminPct),
  };

  // Master math
  const recoupBalance = Math.max(0, Number(budget) + Number(advance));
  const grossMaster = Number(streams) * Number(perStreamNet) + Number(otherIncome);
  const distFee = grossMaster * rates.dist;
  const afterDist = grossMaster - distFee;
  const producerOffTopAmt = producerOffTop ? afterDist * rates.producer : 0;
  const baseForLabel = Math.max(0, afterDist - producerOffTopAmt);
  const recoupApplied = Math.min(baseForLabel, recoupBalance);
  const postRecoupPool = Math.max(0, baseForLabel - recoupApplied);
  const labelShare = postRecoupPool * rates.label;
  const artistShare = postRecoupPool * rates.artist;
  const labelPayout = recoupApplied + labelShare;
  const artistPayout = artistShare;
  const producerPayout = producerOffTopAmt + (!producerOffTop ? labelShare * rates.producer : 0);

  const effectiveStreamDollarForRecoup =
    Number(perStreamNet) * (1 - rates.dist) * (producerOffTop ? (1 - rates.producer) : 1);
  const breakEvenStreams =
    effectiveStreamDollarForRecoup > 0 ? Math.ceil(recoupBalance / effectiveStreamDollarForRecoup) : Infinity;

  // Publishing math
  const writers = [clampPct(w1), clampPct(w2), clampPct(w3), clampPct(w4)];
  const totalWriterPct = writers.reduce((a, b) => a + b, 0);
  const normalized = totalWriterPct === 0 ? [100, 0, 0, 0] : writers.map((p) => (p / totalWriterPct) * 100);

  const pubGross = Number(streams) * Number(pubRate);
  const pubAdminFee = pubGross * rates.pubAdmin;
  const pubNet = pubGross - pubAdminFee;

  // 50/50: Writers / Publisher
  const writersPortion = pubNet * 0.5;
  const publisherPortion = pubNet * 0.5;

  const pubWriterAmounts = normalized.map((pct) => (writersPortion * pct) / 100);
  const artistWriterIncome = pubWriterAmounts[artistWriterIdx] ?? 0;
  const labelWriterIncome = pubWriterAmounts[labelWriterIdx] ?? 0;

  const artistPublisherIncome = publisherOwner === "artist" ? publisherPortion : 0;
  const labelPublisherIncome = publisherOwner === "label" ? publisherPortion : 0;

  const artistPub = artistWriterIncome + artistPublisherIncome;
  const labelPub = labelWriterIncome + labelPublisherIncome;

  // Combined totals
  const artistTotal = artistPayout + artistPub;
  const labelTotal = labelPayout + labelPub;

  // Slider
  const sliderMax = Number.isFinite(breakEvenStreams) ? Math.max(10_000_000, Math.ceil(breakEvenStreams * 2)) : 10_000_000;

  // Scenario calculator
  const scenarioCalc = (s) => {
    // Master
    const g = s * Number(perStreamNet) + Number(otherIncome);
    const df = g * rates.dist;
    const ad = g - df;
    const pot = producerOffTop ? ad - ad * rates.producer : ad;
    const rec = Math.min(pot, recoupBalance);
    const post = Math.max(0, pot - rec);
    const lShare = post * rates.label;
    const aShare = post * rates.artist;
    const pShare = producerOffTop ? ad * rates.producer : lShare * rates.producer;

    // Publishing
    const pg = s * Number(pubRate);
    const pfee = pg * rates.pubAdmin;
    const pnet = pg - pfee;
    const writersHalf = pnet * 0.5;
    const publisherHalf = pnet * 0.5;
    const pWriterAmts = normalized.map((pct) => (writersHalf * pct) / 100);
    const aWriter = pWriterAmts[artistWriterIdx] ?? 0;
    const lWriter = pWriterAmts[labelWriterIdx] ?? 0;
    const aPublisher = publisherOwner === "artist" ? publisherHalf : 0;
    const lPublisher = publisherOwner === "label" ? publisherHalf : 0;

    return {
      s,
      rec,
      lMaster: rec + lShare,
      aMaster: aShare,
      prod: pShare,
      aPub: aWriter + aPublisher,
      lPub: lWriter + lPublisher,
      aTotal: aShare + aWriter + aPublisher,
      lTotal: (rec + lShare) + lWriter + lPublisher,
    };
  };

  const chartData = useMemo(() => {
    const current = scenarioCalc(streams);
    const be = scenarioCalc(Number.isFinite(breakEvenStreams) ? breakEvenStreams : 0);
    return [
      { label: "Break-even", labelPayout: be.lMaster, artistPayout: be.aMaster, producerPayout: be.prod, artistTotal: be.aTotal, labelTotal: be.lTotal },
      { label: "Current", labelPayout: current.lMaster, artistPayout: current.aMaster, producerPayout: current.prod, artistTotal: current.aTotal, labelTotal: current.lTotal },
    ];
  }, [streams, perStreamNet, otherIncome, distPct, budget, advance, artistPct, producerPct, producerOffTop, pubRate, pubAdminPct, w1, w2, w3, w4, artistWriterIdx, labelWriterIdx, publisherOwner]);

  const onExport = () => window.print();

  return (
    <div className="min-h-screen w-full bg-zinc-950 text-zinc-100">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Recoupment + Split Waterfall</h1>
            <p className="text-zinc-400 text-sm mt-1">
              Master recoupment + Publishing (50% Writers / 50% Publisher) with combined totals.
            </p>
          </div>
          <button
            onClick={onExport}
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2 border border-zinc-700 bg-zinc-900"
            title="Export a one-page PDF via your browser's Print dialog"
          >
            <Download size={16} /> Export PDF
          </button>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* LEFT: Inputs */}
          <div className="space-y-6">
            <Section title="Money coming in (Master)">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <LabeledInput label="Money per play (master)" hint="About how much lands per stream to the master side (e.g., $0.0038)." value={perStreamNet} onChange={(v) => setPerStreamNet(Number(v))} step="0.0001" min={0} suffix="$ / stream" />
                <LabeledInput label="Other master money" hint="YouTube/UGC, SoundExchange (master), sync fees, etc." value={otherIncome} onChange={(v) => setOtherIncome(Number(v))} step="0.01" min={0} suffix="$" />
                <div className="md:col-span-2">
                  <label className="block space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm text-zinc-300">
                        <span>Streams</span>
                        <span title="Total plays we're estimating" className="text-zinc-400"><Info size={14} /></span>
                      </div>
                      <span className="text-sm text-zinc-300 font-medium">{fmtNum(streams)}</span>
                    </div>
                    <input type="range" min={0} max={sliderMax} step={1000} value={streams} onChange={(e) => setStreams(Number(e.target.value))} className="w-full accent-emerald-500" />
                  </label>
                </div>
              </div>
            </Section>

            <Section title="Fees & costs (Master)">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <LabeledInput label="Distributor fee" hint="The distro's % before anyone else (e.g., 0% if DistroKid, 15% for some distributors)." value={distPct} onChange={(v) => setDistPct(Number(v))} step="0.1" min={0} max={100} suffix="%" />
                <LabeledInput label="Our budget (recouped)" hint="Promo spend we recoup first (ads, artwork, mix/master, video, PR)." value={budget} onChange={(v) => setBudget(Number(v))} step="1" min={0} suffix="$" />
                <LabeledInput label="Advance (recouped)" hint="Upfront cash to artist; also recouped first." value={advance} onChange={(v) => setAdvance(Number(v))} step="1" min={0} suffix="$" />
                <LabeledInput label="Artist % after recoup (master)" hint="Artist's share of master profits once recoup is complete." value={artistPct} onChange={(v) => setArtistPct(Number(v))} step="0.5" min={0} max={100} suffix="%" />
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                <LabeledInput label="Producer cut" hint="Optional % of master to producer." value={producerPct} onChange={(v) => setProducerPct(Number(v))} step="0.5" min={0} max={100} suffix="%" />
                <label className="flex items-center gap-2 text-sm text-zinc-300">
                  <input type="checkbox" checked={producerOffTop} onChange={(e) => setProducerOffTop(e.target.checked)} className="accent-emerald-500" />
                  Pay producer off-top (before recoup/splits)
                </label>
              </div>
            </Section>

            <Section title="Publishing (50% Writers / 50% Publisher)">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <LabeledInput label="Publishing per play" hint="Estimated $ per stream to publishing (mechanicals + performance)." value={pubRate} onChange={(v) => setPubRate(Number(v))} step="0.0001" min={0} suffix="$ / stream" />
                <LabeledInput label="Admin fee % (e.g., Songtrust 15%)" value={pubAdminPct} onChange={(v) => setPubAdminPct(Number(v))} step="0.5" min={0} max={100} suffix="%" />
                <label className="text-sm text-zinc-300">
                  <div className="mb-1">Publisher Owner (gets publisher 50%)</div>
                  <select value={publisherOwner} onChange={(e) => setPublisherOwner(e.target.value)} className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-zinc-100">
                    <option value="artist">Artist</option>
                    <option value="label">Label</option>
                  </select>
                </label>
                <div></div>

                <LabeledInput label="Writer 1 %" value={w1} onChange={(v) => setW1(Number(v))} step="0.1" min={0} max={100} suffix="%" />
                <LabeledInput label="Writer 2 %" value={w2} onChange={(v) => setW2(Number(v))} step="0.1" min={0} max={100} suffix="%" />
                <LabeledInput label="Writer 3 %" value={w3} onChange={(v) => setW3(Number(v))} step="0.1" min={0} max={100} suffix="%" />
                <LabeledInput label="Writer 4 %" value={w4} onChange={(v) => setW4(Number(v))} step="0.1" min={0} max={100} suffix="%" />

                <label className="text-sm text-zinc-300">
                  <div className="mb-1">Which writer is the <strong>Artist</strong>?</div>
                  <select value={artistWriterIdx} onChange={(e) => setArtistWriterIdx(Number(e.target.value))} className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-zinc-100">
                    <option value={0}>Writer 1</option>
                    <option value={1}>Writer 2</option>
                    <option value={2}>Writer 3</option>
                    <option value={3}>Writer 4</option>
                  </select>
                </label>
                <label className="text-sm text-zinc-300">
                  <div className="mb-1">Which writer is <strong>You / Label</strong>?</div>
                  <select value={labelWriterIdx} onChange={(e) => setLabelWriterIdx(Number(e.target.value))} className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-zinc-100">
                    <option value={0}>Writer 1</option>
                    <option value={1}>Writer 2</option>
                    <option value={2}>Writer 3</option>
                    <option value={3}>Writer 4</option>
                  </select>
                </label>
              </div>
              <p className="text-xs text-zinc-400 mt-3">Tip: Writer %s don't need to add to 100 — we'll normalize them for you.</p>
            </Section>
          </div>

          {/* RIGHT: Outputs */}
          <div className="space-y-6">
            <Section title="Key results" right={<div className="text-xs text-zinc-400">Master + Publishing</div>}>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <Stat label="Break-even (master streams)" value={Number.isFinite(breakEvenStreams) ? fmtNum(breakEvenStreams) : "N/A"} sub="When budget/advance repaid" />
                <Stat label="Artist (master)" value={fmtMoney(artistPayout)} sub={`${fmtNum(streams)} streams`} />
                <Stat label="Label (master)" value={fmtMoney(labelPayout)} sub={`${fmtNum(streams)} streams`} />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                <Stat label="Publishing gross" value={fmtMoney(pubGross)} sub="streams × pub rate" />
                <Stat label="Admin fee" value={fmtMoney(pubAdminFee)} sub={`${clampPct(pubAdminPct)}%`} />
                <Stat label={`Artist (publishing)`} value={fmtMoney(artistPub)} sub={`Writer ${artistWriterIdx + 1} + ${publisherOwner === "artist" ? "Publisher 50%" : "—"}`} />
                <Stat label={`Label (publishing)`} value={fmtMoney(labelPub)} sub={`Writer ${labelWriterIdx + 1} + ${publisherOwner === "label" ? "Publisher 50%" : "—"}`} />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-2 gap-4 mt-4">
                <Stat label="Artist TOTAL" value={fmtMoney(artistTotal)} sub="Master + Publishing" />
                <Stat label="Label TOTAL" value={fmtMoney(labelTotal)} sub="Master + Publishing" />
              </div>

              <div className="mt-6 h-64 bg-zinc-900/30 border border-zinc-800 rounded-2xl p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeOpacity={0.1} />
                    <XAxis dataKey="label" tick={{ fill: "#a1a1aa" }} />
                    <YAxis tick={{ fill: "#a1a1aa" }} />
                    <RechartsTooltip formatter={(v) => fmtMoney(Number(v))} contentStyle={{ background: "#0a0a0a", border: "1px solid #27272a", borderRadius: 12, color: "#e4e4e7" }} />
                    <Legend />
                    <Bar dataKey="labelPayout" name="Label payout" stackId="a" fill="#22c55e" />
                    <Bar dataKey="artistPayout" name="Artist payout" stackId="a" fill="#3b82f6" />
                    <Bar dataKey="producerPayout" name="Producer" stackId="a" fill="#eab308" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Section>

            <Section title="Scenario cards" right={<div className='text-xs text-zinc-400'>500k / 1M / 5M streams</div>}>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[500_000, 1_000_000, 5_000_000].map((s) => {
                  const r = (function() {
                    // reuse scenarioCalc without recreating array each render
                    const g = s * Number(perStreamNet) + Number(otherIncome);
                    const df = g * rates.dist;
                    const ad = g - df;
                    const pot = producerOffTop ? ad - ad * rates.producer : ad;
                    const rec = Math.min(pot, recoupBalance);
                    const post = Math.max(0, pot - rec);
                    const lShare = post * rates.label;
                    const aShare = post * rates.artist;
                    const pShare = producerOffTop ? ad * rates.producer : lShare * rates.producer;
                    const pg = s * Number(pubRate);
                    const pfee = pg * rates.pubAdmin;
                    const pnet = pg - pfee;
                    const writersHalf = pnet * 0.5;
                    const publisherHalf = pnet * 0.5;
                    const writers = [clampPct(w1), clampPct(w2), clampPct(w3), clampPct(w4)];
                    const totalWriterPct = writers.reduce((a, b) => a + b, 0);
                    const normalized = totalWriterPct === 0 ? [100, 0, 0, 0] : writers.map((p) => (p / totalWriterPct) * 100);
                    const pWriterAmts = normalized.map((pct) => (writersHalf * pct) / 100);
                    const aWriter = pWriterAmts[artistWriterIdx] ?? 0;
                    const lWriter = pWriterAmts[labelWriterIdx] ?? 0;
                    const aPublisher = publisherOwner === "artist" ? publisherHalf : 0;
                    const lPublisher = publisherOwner === "label" ? publisherHalf : 0;
                    return {
                      rec,
                      lMaster: rec + lShare,
                      aMaster: aShare,
                      prod: pShare,
                      aPub: aWriter + aPublisher,
                      lPub: lWriter + lPublisher,
                      aTotal: aShare + aWriter + aPublisher,
                      lTotal: (rec + lShare) + lWriter + lPublisher,
                    };
                  })();
                  return (
                    <div key={s} className="rounded-2xl bg-zinc-900/60 border border-zinc-800 p-4">
                      <div className="text-xs uppercase tracking-wide text-zinc-400">{fmtNum(s)} streams</div>
                      <div className="mt-2 space-y-1 text-sm">
                        <div className="flex justify-between"><span>Artist (master)</span><span className="font-semibold">{fmtMoney(r.aMaster)}</span></div>
                        <div className="flex justify-between"><span>Label (master)</span><span className="font-semibold">{fmtMoney(r.lMaster)}</span></div>
                        <div className="flex justify-between"><span>Artist (publ.)</span><span className="font-semibold">{fmtMoney(r.aPub)}</span></div>
                        <div className="flex justify-between"><span>Label (publ.)</span><span className="font-semibold">{fmtMoney(r.lPub)}</span></div>
                        <div className="flex justify-between text-zinc-400"><span>Recoup applied</span><span>{fmtMoney(r.rec)}</span></div>
                        <div className="flex justify-between text-emerald-400"><span>Artist TOTAL</span><span className="font-semibold">{fmtMoney(r.aTotal)}</span></div>
                        <div className="flex justify-between text-emerald-400"><span>Label TOTAL</span><span className="font-semibold">{fmtMoney(r.lTotal)}</span></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>

            <Section title="Plain-English explainer">
              <ul className="list-disc pl-5 space-y-2 text-sm text-zinc-300">
                <li><strong>Master money</strong> = streams × money-per-play (master) + other master income.</li>
                <li><strong>Distributor fee</strong> comes off the top → then budget/advance recoup → then you split master profits by %.</li>
                <li><strong>Publishing money</strong> = streams × publishing-per-play. Admin % off → split 50% to Writers (by writer %) and 50% to the selected Publisher Owner.</li>
                <li><strong>Totals</strong> show each side's Master + Publishing combined.</li>
              </ul>
            </Section>
          </div>
        </div>

        <footer className="mt-10 text-xs text-zinc-500">
          Built for transparent conversations: price budgets, set expectations, and see total payouts.
        </footer>
      </div>
    </div>
  );
}
