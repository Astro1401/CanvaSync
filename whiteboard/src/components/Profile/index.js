import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { API_BASE_URL, clearStoredAuth, getAuthHeaders } from "../../utils/api";
import styles from "./index.module.css";

const Profile = () => {
  const [profile, setProfile] = useState(null);
  const [canvases, setCanvases] = useState([]);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let isActive = true;

    const loadProfile = async () => {
      try {
        const [profileResponse, canvasesResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/users/me`, {
            headers: getAuthHeaders(),
          }),
          fetch(`${API_BASE_URL}/canvas/list`, {
            headers: getAuthHeaders(),
          }),
        ]);

        if (profileResponse.status === 401 || canvasesResponse.status === 401) {
          clearStoredAuth();
          navigate("/login");
          return;
        }

        const profileData = await profileResponse.json();
        const canvasesData = await canvasesResponse.json();

        if (!profileResponse.ok) {
          throw new Error(profileData.error || "Failed to load profile");
        }

        if (!canvasesResponse.ok) {
          throw new Error(canvasesData.error || "Failed to load canvases");
        }

        if (isActive) {
          setProfile(profileData);
          setCanvases(canvasesData || []);
        }
      } catch (profileError) {
        if (isActive) {
          setError(profileError.message);
        }
      }
    };

    loadProfile();

    return () => {
      isActive = false;
    };
  }, [navigate]);

  const stats = useMemo(() => {
    const totalElements = canvases.reduce(
      (sum, canvas) => sum + (canvas.elements?.length || 0),
      0
    );
    const sharedCanvases = canvases.filter(
      (canvas) => String(canvas.owner) !== String(profile?._id)
    ).length;

    return {
      totalCanvases: canvases.length,
      totalElements,
      sharedCanvases,
    };
  }, [canvases, profile]);

  return (
    <main className={styles.profilePage}>
      <section className={styles.profilePanel}>
        <div className={styles.header}>
          <div>
            <p>Account</p>
            <h1>CanvaSync Profile</h1>
          </div>
          <Link to="/" className={styles.backLink}>
            Back to board
          </Link>
        </div>

        {error && <p className={styles.error}>{error}</p>}

        {!profile && !error && <p className={styles.status}>Loading profile...</p>}

        {profile && (
          <>
            <div className={styles.statsGrid}>
              <div>
                <strong>{stats.totalCanvases}</strong>
                <span>Canvases</span>
              </div>
              <div>
                <strong>{stats.totalElements}</strong>
                <span>Elements</span>
              </div>
              <div>
                <strong>{stats.sharedCanvases}</strong>
                <span>Shared with you</span>
              </div>
            </div>

            <div className={styles.details}>
              <label>Email</label>
              <strong>{profile.email}</strong>
              <label>User ID</label>
              <span>{profile._id}</span>
            </div>
          </>
        )}
      </section>
    </main>
  );
};

export default Profile;
