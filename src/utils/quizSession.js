// The live record a quiz starts from: sessions/{pin} for a game launched on its own code, or
// play/{eventId}/slots/{slotId}/run for a game started inside an event (same shape in both).
export function quizSessionRecord(quiz, quizId) {
  return {
    quizId: quizId || quiz.id || null,
    quiz: {
      title: quiz.title || '', questions: quiz.questions || [], coverImageURL: quiz.coverImageURL || null,
      answerButtonStyle: quiz.answerButtonStyle || 'text', questionLayout: quiz.questionLayout || 'boxed',
      manualTimer: !!quiz.manualTimer, displayLanguage: quiz.displayLanguage || 'he',
      closingSlide: quiz.closingSlide || null,
    },
    status: 'lobby',
    currentIndex: -1,
    questionStartedAt: null,
    players: {},
    answers: {},
    createdAt: Date.now(),
  };
}
