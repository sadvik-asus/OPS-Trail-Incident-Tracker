import User from '../models/User.js';

export async function listUsers(req, res, next) {
  if (req.principal?.kind !== 'user') {
    return res.status(403).json({
      success: false,
      error: { code: 403, message: 'Guest sessions cannot access users' },
    });
  }

  try {
    const users = await User.find({})
      .select('_id name email')
      .sort({ name: 1, email: 1 });
    return res.status(200).json({
      success: true,
      data: users.map((user) => ({
        id: user._id.toString(),
        name: user.name?.trim() || user.email,
      })),
    });
  } catch (error) {
    return next(error);
  }
}
