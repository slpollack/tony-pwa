// Ported verbatim from wendler-tracker.html lines 1027-1249
import { LIFTS, LIFT_LABEL, calculateE1RM, type Lift, type Workout, type TrainingMaxes } from './wendler'

export const WENDLER_PRINCIPLES = [
  { text: "Start too light. Progress slowly. Break PRs.", attribution: "Jim Wendler" },
  { text: "The training max is a lie. Treat it as a tool, not a measurement.", attribution: "5/3/1 Forever" },
  { text: "Leave reps in the tank. The AMRAP isn't a max effort every time.", attribution: "Jim Wendler" },
  { text: "Strength is built over years, not weeks. Be the tortoise.", attribution: "Jim Wendler" },
  { text: "If you can't recover, you can't progress. Sleep and food first.", attribution: "5/3/1 Forever" },
  { text: "Hard sets are not productive sets. Productive sets are productive sets.", attribution: "Jim Wendler" },
  { text: "When in doubt, train less. Most lifters do too much, not too little.", attribution: "5/3/1 Forever" },
]

export function getAmrapHistory(lift: Lift, workouts: Workout[]) {
  const history: { date: string; week: number; cycle: number; weight: number; reps: number; e1RM: number | null; pct: number }[] = []
  for (const w of workouts) {
    for (const l of (w.lifts || [])) {
      if (l.lift !== lift) continue
      const amrapSet = l.sets.find(s => s.amrap && s.reps)
      if (!amrapSet) continue
      history.push({
        date: w.date, week: w.week, cycle: w.cycle,
        weight: amrapSet.weight, reps: amrapSet.reps!,
        e1RM: calculateE1RM(amrapSet.weight, amrapSet.reps!),
        pct: amrapSet.pct
      })
    }
  }
  return history.sort((a, b) => a.date.localeCompare(b.date))
}

export function analyzeLiftHealth(lift: Lift, workouts: Workout[], currentTM: number) {
  const history = getAmrapHistory(lift, workouts)
  if (history.length === 0) return { status: 'no-data', history }

  const week3s = history.filter(h => h.week === 3)
  const latest = history[history.length - 1]

  const latestCycle = Math.max(...history.map(h => h.cycle))
  const cycleData = history.filter(h => h.cycle === latestCycle)
  const latestWeek3 = week3s[week3s.length - 1]

  let status = 'healthy'
  const messages: string[] = []

  if (latestWeek3) {
    if (latestWeek3.reps < 1) {
      status = 'critical'
      messages.push(`Missed the Week 3 single. TM definitely too high.`)
    } else if (latestWeek3.reps < 3) {
      status = 'reset'
      messages.push(`Only ${latestWeek3.reps} rep${latestWeek3.reps === 1 ? '' : 's'} on Week 3 — TM is too high. Wendler's rule: reset when AMRAP drops below 3.`)
    } else if (latestWeek3.reps >= 3 && latestWeek3.reps <= 5) {
      status = 'healthy'
      messages.push(`Solid Week 3 (${latestWeek3.reps} reps). TM is well-calibrated.`)
    } else if (latestWeek3.reps > 7) {
      status = 'tm-low'
      messages.push(`${latestWeek3.reps} reps on Week 3 single is a lot. Your TM may be too conservative.`)
    } else {
      status = 'strong'
      messages.push(`Strong Week 3 (${latestWeek3.reps} reps). You're in the sweet spot.`)
    }
  }

  if (week3s.length >= 2) {
    const prev = week3s[week3s.length - 2]
    const curr = week3s[week3s.length - 1]
    if (curr.reps < prev.reps - 1) {
      messages.push(`Week 3 reps dropped from ${prev.reps} to ${curr.reps} cycle-over-cycle.`)
    } else if (curr.reps > prev.reps) {
      messages.push(`Week 3 reps improved from ${prev.reps} to ${curr.reps}. Progress.`)
    }
  }

  let bestE1RM = 0
  for (const h of history) {
    if ((h.e1RM ?? 0) > bestE1RM) bestE1RM = h.e1RM ?? 0
  }
  const suggestedTM = Math.round(bestE1RM * 0.85)

  let resetTM = currentTM
  if (status === 'reset' || status === 'critical') {
    resetTM = Math.round(currentTM * 0.9 / 5) * 5
  } else if (status === 'tm-low') {
    resetTM = Math.round(currentTM * 1.05 / 5) * 5
  }

  return { status, messages, history, bestE1RM, suggestedTM, resetTM, latestWeek3, cycleData, latest }
}

export function generateInsights(
  workouts: Workout[],
  otherSessions: { date: string; type: string }[],
  trainingMaxes: TrainingMaxes
) {
  const insights: {
    severity: string; title: string; body: string;
    action?: { label: string; lift: Lift; newTM: number };
    principle?: { text: string; attribution: string }
  }[] = []

  if (workouts.length === 0) {
    insights.push({
      severity: 'info',
      title: 'Welcome to Iron Ledger',
      body: "Once you log a few sessions, this Coach view will analyze your AMRAP performances and surface specific recommendations. The most important data point is the Week 3 AMRAP — that's where the program tells you the truth about your TM."
    })
    return insights
  }

  const liftAnalyses: Record<string, ReturnType<typeof analyzeLiftHealth>> = {}
  for (const lift of LIFTS) {
    liftAnalyses[lift] = analyzeLiftHealth(lift, workouts, trainingMaxes[lift])
  }

  for (const lift of LIFTS) {
    const analysis = liftAnalyses[lift]
    if (analysis.status === 'no-data') continue
    const liftName = LIFT_LABEL[lift]
    if (analysis.status === 'reset' || analysis.status === 'critical') {
      insights.push({
        severity: 'action',
        title: `${liftName}: Reset TM Recommended`,
        body: `${analysis.messages.join(' ')} Current TM is <strong>${trainingMaxes[lift]}</strong>. Suggested reset: <strong>${(analysis as any).resetTM}</strong> (~10% drop). Your honest TM from best AMRAP is around <strong>${(analysis as any).suggestedTM}</strong>.`,
        action: { label: `Reset ${liftName} TM to ${(analysis as any).resetTM}`, lift, newTM: (analysis as any).resetTM }
      })
    } else if (analysis.status === 'tm-low') {
      insights.push({
        severity: 'watch',
        title: `${liftName}: TM May Be Conservative`,
        body: `${analysis.messages.join(' ')} Current is <strong>${trainingMaxes[lift]}</strong>; you could try <strong>${(analysis as any).resetTM}</strong>.`,
        action: { label: `Bump ${liftName} TM to ${(analysis as any).resetTM}`, lift, newTM: (analysis as any).resetTM }
      })
    } else if (analysis.status === 'healthy' || analysis.status === 'strong') {
      insights.push({
        severity: 'good',
        title: `${liftName}: On Track`,
        body: `${analysis.messages.join(' ')} Keep the cycle running as designed.`
      })
    }
  }

  const lastWorkout = workouts[workouts.length - 1]
  if (lastWorkout && lastWorkout.week === 4 && lastWorkout.day === 'C') {
    insights.unshift({
      severity: 'info',
      title: 'Cycle Complete',
      body: "You just finished a full 4-week cycle. Take a moment before starting the next one. Review the lift-by-lift analysis below and consider whether any TMs need resetting."
    })
  }

  const recentDays = 7
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - recentDays)
  const cutoffISO = cutoff.toISOString().split('T')[0]

  const recentLifting = workouts.filter(w => w.date >= cutoffISO).length
  const recentOther = (otherSessions || []).filter(s => s.date >= cutoffISO).length
  const totalRecent = recentLifting + recentOther

  if (totalRecent >= 6) {
    insights.push({
      severity: 'watch',
      title: 'High Training Frequency',
      body: `You've logged <strong>${recentLifting} lifting + ${recentOther} other</strong> sessions in the last 7 days. At 45 with serious training stress, watch for fatigue signals — flat AMRAPs, sleep issues, joint discomfort. If anything's off, a deload day is cheaper than an injury.`
    })
  }

  if (workouts.length > 0) {
    const lastDate = new Date(lastWorkout.date + 'T12:00:00')
    const daysSince = Math.floor((Date.now() - lastDate.getTime()) / (1000 * 60 * 60 * 24))
    if (daysSince > 10) {
      insights.push({
        severity: 'info',
        title: 'Welcome Back',
        body: `It's been <strong>${daysSince} days</strong> since your last session. Consider easing back in — drop your first session intensity by 10-15% or treat it as a deload day. Your body will thank you.`
      })
    }
  }

  if (insights.length === 0 || insights.every(i => i.severity === 'good')) {
    const principle = WENDLER_PRINCIPLES[Math.floor(Math.random() * WENDLER_PRINCIPLES.length)]
    insights.push({
      severity: 'info',
      title: 'Stay the Course',
      body: "Everything looks healthy. The program is working. Don't overthink it.",
      principle
    })
  }

  return insights
}
