import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import styles from './index.module.css';
import { API_BASE_URL } from '../../utils/api';

const Register = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      alert("Passwords don't match");
      return;
    }
    try {
      const response = await fetch(`${API_BASE_URL}/users/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        alert('Registration successful');
        navigate('/login');
      } else {
        alert(data.error || data.message || 'Registration failed');
      }
    } catch (error) {
      console.error('Registration error:', error);
      alert(`Registration request failed. ${error.message}`);
    }
  };

  return (
    <div className={styles.registerContainer}>
      <section className={styles.authShell}>
        <div className={styles.brandPanel}>
          <div className={styles.logoMark} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <p className={styles.eyebrow}>Start sketching faster</p>
          <h1>CanvaSync</h1>
          <p className={styles.brandCopy}>
            Turn rough thoughts into saved canvases you can revisit, rename, and
            share without losing flow.
          </p>
        </div>

        <div className={styles.formPanel}>
          <div className={styles.formHeader}>
            <p>Create workspace</p>
            <h2>Register for CanvaSync</h2>
          </div>
          <form onSubmit={handleSubmit} className={styles.registerForm}>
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
            <input
              type="password"
              placeholder="Confirm Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <button type="submit">Register</button>
          </form>
          <p>
            Already have an account? <Link to="/login">Login here</Link>
          </p>
        </div>
      </section>
    </div>
  );
};

export default Register;
