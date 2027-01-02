import { useLocation, useNavigate } from 'react-router-dom';
import AuthForm from '../components/AuthForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Signin() {
  const { signin, startDemoSession } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const destination = location.state?.from?.pathname || '/';

  async function handleSignin(credentials) {
    await signin(credentials);
    navigate(destination, { replace: true });
  }

  async function handleDemo() {
    await startDemoSession();
    navigate('/', { replace: true });
  }

  return <AuthForm mode="signin" onSubmit={handleSignin} onDemo={handleDemo} />;
}
