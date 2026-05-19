// Ported verbatim from wendler-tracker.html lines 1834-2036
import { calculateE1RM, getDayConfig, WEEK_SCHEMES, LIFT_LABEL, type Workout, type DayId } from './wendler'

// ---- Voice strings — copy verbatim, do NOT paraphrase ----
export const TONY_GREETINGS = [
  "Look who showed up.",
  "Booyah! You did the work.",
  "Decide, commit, succeed — and you just did.",
  "Bring it. You brought it.",
  "Another one in the books, my friend.",
  "Do your best, forget the rest — you crushed it.",
  "X marks the spot — and the spot is right here.",
  "Tony's in the house and so are you.",
]

export const TONY_SIGNOFFS = [
  "Bring it tomorrow. — Tony",
  "Do your best, forget the rest. — Tony",
  "Decide. Commit. Succeed. — Tony",
  "Stay focused, stay strong. — Tony",
  "Keep it tight, keep it right. — Tony",
  "Push past your sticking point. — Tony",
  "Be the best version of yourself. — Tony",
  "Rest like a champion, return like a beast. — Tony",
]

export function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

export function analyzeCompletedWorkout(workout: Workout) {
  let totalSets = 0
  let completedSets = 0
  let totalVolume = 0
  const amraps: { lift: string; weight: number; reps: number; prescribed: number; performance: number; e1RM: number | null }[] = []

  for (const liftData of (workout.lifts || [])) {
    const lift = liftData.lift
    for (const s of (liftData.sets || [])) {
      totalSets++
      if (s.done) completedSets++
      if (s.reps && s.weight) totalVolume += s.reps * s.weight
      if (s.amrap && s.reps) {
        amraps.push({
          lift,
          weight: s.weight,
          reps: s.reps,
          prescribed: s.prescribedReps,
          performance: s.reps - s.prescribedReps,
          e1RM: calculateE1RM(s.weight, s.reps)
        })
      }
    }
    for (const s of (liftData.supplemental || [])) {
      totalSets++
      if (s.done) completedSets++
      if (s.reps && s.weight) totalVolume += s.reps * s.weight
    }
  }

  return {
    totalSets,
    completedSets,
    completionRate: totalSets ? completedSets / totalSets : 0,
    amraps,
    totalVolume: Math.round(totalVolume),
    allCompleted: completedSets === totalSets,
    notes: workout.notes,
    rpe: workout.rpe,
    week: workout.week,
    day: workout.day
  }
}

export function getPriorAmrapForLift(lift: string, workouts: Workout[], beforeDate: string) {
  const all = workouts
    .filter(w => w.date < beforeDate)
    .flatMap(w => (w.lifts || []).map(l => ({ workout: w, lift: l })))
    .filter(x => x.lift.lift === lift)

  for (let i = all.length - 1; i >= 0; i--) {
    const amrapSet = all[i].lift.sets.find(s => s.amrap && s.reps)
    if (amrapSet) {
      return {
        weight: amrapSet.weight,
        reps: amrapSet.reps!,
        e1RM: calculateE1RM(amrapSet.weight, amrapSet.reps!),
        week: all[i].workout.week,
        cycle: all[i].workout.cycle,
        date: all[i].workout.date
      }
    }
  }
  return null
}

export function generateTonyDebrief(workout: Workout, wasCycleEnd: boolean, allWorkouts: Workout[], nextDay: DayId, nextWeek: number, nextCycle: number) {
  const analysis = analyzeCompletedWorkout(workout)
  const messages: string[] = []
  let calloutHTML = ''

  if (analysis.allCompleted) {
    messages.push(pickRandom([
      `<strong>Every set, every rep — done.</strong> That's how it's supposed to look. Not flashy, just <em>handled</em>.`,
      `<strong>Full sweep on the sets.</strong> Showed up, dialed in, finished the job. That's championship behavior right there.`,
      `<strong>Complete workout, complete commitment.</strong> Doesn't get any better than this. Quality reps stack into pounds on the bar.`
    ]))
  } else if (analysis.completionRate >= 0.7) {
    messages.push(`Solid work today — <strong>${analysis.completedSets} of ${analysis.totalSets} sets</strong> in the books. Not every workout is a clean sweep, and that's okay. The rep <em>you did</em> is the one that counts.`)
  } else {
    messages.push(`You logged <strong>${analysis.completedSets} of ${analysis.totalSets} sets</strong>. Listen — life happens, bodies happen. A short workout is infinitely better than no workout. <em>Showing up is the win.</em>`)
  }

  if (analysis.amraps.length > 0) {
    let amrapStatHTML = '<div class="tony-stat-grid">'
    const amrapCommentary: string[] = []

    for (const a of analysis.amraps) {
      const liftName = LIFT_LABEL[a.lift as keyof typeof LIFT_LABEL] ?? a.lift
      const overByReps = a.reps - a.prescribed
      let perfClass = 'good'
      if (a.reps < a.prescribed) perfClass = 'bad'
      else if (overByReps === 0) perfClass = 'warn'
      else if (overByReps >= 3) perfClass = 'good'

      amrapStatHTML += `
        <div class="tony-stat">
          <div class="stat-label">${liftName} AMRAP</div>
          <div class="stat-value ${perfClass}">${a.weight} × ${a.reps}</div>
        </div>
      `

      const prior = getPriorAmrapForLift(a.lift, allWorkouts, workout.date)

      if (a.reps < a.prescribed) {
        amrapCommentary.push(`<strong>${liftName}:</strong> Missed the prescribed reps (${a.reps} vs ${a.prescribed}). Don't sweat it — this is data, not failure. <em>Your TM is telling you something.</em> Check the Coach tab; might be time for a reset.`)
      } else if (overByReps === 0) {
        amrapCommentary.push(`<strong>${liftName}:</strong> Hit the prescribed reps and called it. Smart. <em>Leaving reps in the tank is a Wendler move.</em> That's discipline.`)
      } else if (overByReps >= 5) {
        amrapCommentary.push(`<strong>${liftName}:</strong> ${a.reps} reps?! That's a <em>monster</em> AMRAP, my friend. Estimated 1RM about ${a.e1RM}. Just make sure you're not leaving so many in the tank that your TM's too low to make you work.`)
      } else {
        amrapCommentary.push(`<strong>${liftName}:</strong> ${a.reps} reps when ${a.prescribed} was asked — that's a rep PR-worthy AMRAP. Estimated 1RM around ${a.e1RM}. <em>That's what we're looking for.</em>`)
      }

      if (prior && prior.cycle !== workout.cycle) {
        const e1RMChange = (a.e1RM ?? 0) - (prior.e1RM ?? 0)
        if (e1RMChange > 5) {
          amrapCommentary.push(`└─ Up from <strong>${prior.weight}×${prior.reps}</strong> last cycle. e1RM +${e1RMChange}. <em>That's real progress.</em>`)
        } else if (e1RMChange < -5) {
          amrapCommentary.push(`└─ Down from <strong>${prior.weight}×${prior.reps}</strong> last cycle. e1RM ${e1RMChange}. Not the direction we want — might be fatigue, might be the TM. Check it.`)
        }
      }
    }
    amrapStatHTML += '</div>'
    calloutHTML = amrapStatHTML
    messages.push(...amrapCommentary)
  }

  if (analysis.totalVolume > 0) {
    messages.push(`Total work today: <strong>${analysis.totalVolume.toLocaleString()} lbs</strong> moved. That's not nothing. <em>Every pound counts.</em>`)
  }

  if (wasCycleEnd) {
    messages.push(`🔥 <strong>And that's a wrap on the cycle!</strong> Four weeks. Twelve sessions. You showed up, you did the work. TMs just bumped automatically. Take a beat, hydrate, and come back ready to bring it. <em>This is how strength is built.</em>`)
  }

  if (analysis.rpe !== null && analysis.rpe !== undefined) {
    if (analysis.rpe >= 9) {
      messages.push(`RPE ${analysis.rpe}/10? That was a <em>grinder</em>. One or two of those a month is fine. Five of those a month is asking for trouble. Listen to your body, my friend.`)
    } else if (analysis.rpe <= 5) {
      messages.push(`RPE ${analysis.rpe}/10 — felt easy, huh? <em>Good.</em> That's the program working. Easy training weights, hard AMRAPs. That's the recipe.`)
    } else {
      messages.push(`RPE ${analysis.rpe}/10. Right in the zone — challenging but sustainable. <em>That's the sweet spot.</em>`)
    }
  }

  if (analysis.notes && analysis.notes.trim()) {
    messages.push(`Noted what you wrote: <em>"${analysis.notes.trim()}"</em>. Keep tracking that subjective stuff — patterns matter more than any single number.`)
  }

  const nextDayConfig = getDayConfig(nextDay)
  const nextWeekName = WEEK_SCHEMES[nextWeek].name
  if (wasCycleEnd) {
    messages.push(`Next up: <strong>Cycle ${nextCycle}, Week 1.</strong> Fresh start, slightly heavier TMs. <em>You earned it.</em>`)
  } else {
    messages.push(`Next session: <strong>${nextDayConfig.name} (${nextDayConfig.lifts.map(l => LIFT_LABEL[l]).join(' + ')})</strong> — Week ${nextWeek}, ${nextWeekName}. Get your recovery in. <em>Sleep is a steroid.</em>`)
  }

  return { messages, calloutHTML }
}
