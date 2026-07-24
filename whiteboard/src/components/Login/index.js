import React, { useState, useContext, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import styles from './index.module.css';
import boardContext from '../../store/board-context';
import { API_BASE_URL, TOKEN_KEY } from '../../utils/api';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setUserLoginStatus } = useContext(boardContext);

  useEffect(() => {
    const token = searchParams.get('token');
    const error = searchParams.get('error');

    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
      setUserLoginStatus(true);
      navigate('/', { replace: true });
      return;
    }

    if (error) {
      alert('Google login failed. Please try again.');
      navigate('/login', { replace: true });
    }
  }, [navigate, searchParams, setUserLoginStatus]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await fetch(`${API_BASE_URL}/users/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        localStorage.setItem(TOKEN_KEY, data.token);
        setUserLoginStatus(true);
        navigate('/');
      } else {
        alert(data.error || data.message || 'Login failed. Please check your email and password.');
      }
    } catch (error) {
      console.error('Login error:', error);
      alert(`Login request failed. ${error.message}`);
    }
  };

  return (
    <div className={styles.loginContainer}>
      <section className={styles.authShell}>
        <div className={styles.brandPanel}>
          <div className={styles.logoMark} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <p className={styles.eyebrow}>Collaborative canvas</p>
          <h1>CanvaSync</h1>
          <p className={styles.brandCopy}>
            Create, save, and share whiteboards with a workspace that feels calm,
            focused, and ready for real-time ideas.
          </p>
          <div className={styles.featureRow}>
            <span>Live sync</span>
            <span>Secure boards</span>
            <span>Atlas saved</span>
          </div>
        </div>

        <div className={styles.formPanel}>
          <div className={styles.formHeader}>
            <p>Welcome back</p>
            <h2>Login to CanvaSync</h2>
          </div>
          <form onSubmit={handleSubmit} className={styles.loginForm}>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="submit">Login</button>
            <div className={styles.divider}>
              <span>or</span>
            </div>
            <a className={styles.googleButton} href={`${API_BASE_URL}/users/google`}>
              Continue with Google
            </a>
          </form>
          <p>
            Don't have an account? <Link to="/register">Register here</Link>
          </p>
        </div>
      </section>
    </div>
  );
};

export default Login;
