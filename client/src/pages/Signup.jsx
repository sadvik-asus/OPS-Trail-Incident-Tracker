import { useNavigate } from 'react-router-dom';
import AuthForm from '../components/AuthForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Signup() {
  const { signup, startDemoSession } = useAuth();
  const navigate = useNavigate();

  async function handleSignup(credentials) {
    await signup(credentials);
    navigate('/', { replace: true });
  }

  async function handleDemo() {
    await startDemoSession();
    navigate('/', { replace: true });
  }

  return <AuthForm mode="signup" onSubmit={handleSignup} onDemo={handleDemo} />;
}
