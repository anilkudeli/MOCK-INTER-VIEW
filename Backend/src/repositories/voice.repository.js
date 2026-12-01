export class VoiceRepository {
  constructor({ VoiceAudio, Transcription, InterviewSession, InterviewQuestion, InterviewAnswer }) {
    this.VoiceAudio = VoiceAudio;
    this.Transcription = Transcription;
    this.InterviewSession = InterviewSession;
    this.InterviewQuestion = InterviewQuestion;
    this.InterviewAnswer = InterviewAnswer;
  }
  findSession(id, userId) { return this.InterviewSession.findOne({ _id: id, userId, deletedAt: null }); }
  findQuestion(sessionId, questionId) { return this.InterviewQuestion.findOne({ _id: questionId, sessionId }); }
  findAnswer(sessionId, questionId, userId) { return this.InterviewAnswer.findOne({ sessionId, questionId, userId, deletedAt: null }); }
  findAudio(id, userId) { return this.VoiceAudio.findOne({ _id: id, userId, deletedAt: null }); }
  findTranscription(id, userId) { return this.Transcription.findOne({ _id: id, userId }); }
  findTranscriptionByAudio(audioId, userId) { return this.Transcription.findOne({ audioId, userId }); }
  findCachedTTS(questionId, textHash) { return this.VoiceAudio.findOne({ kind: 'tts', questionId, textHash, deletedAt: null }).sort({ createdAt: -1 }); }
  async userAudioBytes(userId) {
    const result = await this.VoiceAudio.aggregate([{ $match: { userId, deletedAt: null } }, { $group: { _id: null, bytes: { $sum: '$size' } } }]);
    return result[0]?.bytes || 0;
  }
  createAudio(data) { return this.VoiceAudio.create(data); }
  createTranscription(data) { return this.Transcription.create(data); }
  updateAudioStatus(audioId, status) { return this.VoiceAudio.updateOne({ _id: audioId }, { $set: { transcriptionStatus: status } }); }
  async updateTranscription(id, update) { return this.Transcription.findOneAndUpdate({ _id: id }, { $set: update }, { returnDocument: 'after', runValidators: true }); }
  createAnswer(data) { return this.InterviewAnswer.create(data); }
  updateAnswerTranscript(answerId, update) { return this.InterviewAnswer.findOneAndUpdate({ _id: answerId }, { $set: update }, { returnDocument: 'after', runValidators: true }); }
  async deleteAudioAndTranscription(audioId, userId) {
    const audio = await this.VoiceAudio.findOneAndUpdate({ _id: audioId, userId, deletedAt: null }, { $set: { deletedAt: new Date() } }, { returnDocument: 'after' });
    if (audio) await this.Transcription.deleteMany({ audioId, userId });
    return audio;
  }
  async rerecord(sessionId, questionId, userId) {
    const answer = await this.InterviewAnswer.findOne({ sessionId, questionId, userId, deletedAt: null });
    if (answer) {
      await this.Transcription.deleteMany({ sessionId, questionId, userId });
      await this.VoiceAudio.updateMany({ sessionId, questionId, userId, kind: 'answer', deletedAt: null }, { $set: { deletedAt: new Date() } });
      await this.InterviewAnswer.findOneAndUpdate({ _id: answer._id }, { $set: { deletedAt: new Date() } }, { runValidators: true });
    }
  }
  listRetentionExpired(cutoff) { return this.VoiceAudio.find({ deletedAt: null, createdAt: { $lte: cutoff } }).limit(500).lean(); }
  softDeleteAudio(id) { return this.VoiceAudio.findOneAndUpdate({ _id: id, deletedAt: null }, { $set: { deletedAt: new Date() } }, { returnDocument: 'after' }); }
}
