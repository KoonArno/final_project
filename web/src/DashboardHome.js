// File: web/src/DashboardHome.js
// (นี่คือโค้ดสำหรับหน้า Dashboard หลัก ให้แสดงการ์ดรายวิชา)

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom'; // ⭐️ 1. Import Link
import { api } from './auth';
import { 
  Grid, 
  Card, 
  CardContent, 
  Typography, 
  Box, 
  CircularProgress,
  Alert 
} from '@mui/material';
import SchoolIcon from '@mui/icons-material/School';
import GroupIcon from '@mui/icons-material/Group';

const dashboardStyle = { padding: '20px', maxWidth: '1200px', margin: '0 auto' };

function DashboardHome() { // ⭐️ ชื่อ Component คือ DashboardHome
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // ⭐️ 2. ดึงข้อมูลวิชาทั้งหมด
    const fetchSubjects = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await api.get('/admin/subjects'); 
        setSubjects(response.data);
      } catch (err) {
        console.error("Failed to fetch subjects:", err);
        setError(err.response?.data?.error || "Failed to load subjects.");
      } finally {
        setLoading(false);
      }
    };

    fetchSubjects();
  }, []);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error" sx={{ m: 2 }}>{error}</Alert>;
  }

  return (
    <div style={dashboardStyle}>
      <Typography variant="h4" gutterBottom>
        Subjects Dashboard
      </Typography>
      
      {/* ⭐️ 3. วนลูปสร้างการ์ด */}
      <Grid container spacing={3}>
        {subjects.map((subject) => (
          <Grid item xs={12} sm={6} md={4} key={subject.subject_id}>
            
            {/* ⭐️ 4. ทำให้การ์ดเป็นลิงก์ไปยังหน้า Logs */}
            <Link 
              to={`/logs?subject_id=${subject.subject_id}`} 
              style={{ textDecoration: 'none' }}
            >
              <Card sx={{ 
                height: '100%', 
                '&:hover': { 
                  boxShadow: '0 4px 20px 0 rgba(0,0,0,0.12)',
                  transform: 'translateY(-2px)'
                },
                transition: 'all 0.3s ease-in-out'
              }}>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                    <SchoolIcon color="primary" sx={{ mr: 1 }} />
                    <Typography variant="h6" component="div" noWrap title={subject.name}>
                      {subject.name}
                    </Typography>
                  </Box>
                  <Typography sx={{ mb: 1.5 }} color="text.secondary">
                    Code: {subject.code}
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <GroupIcon fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
                    <Typography variant="body2" color="text.secondary">
                      {subject._count.users} Enrolled
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Link>
          </Grid>
        ))}
      </Grid>
    </div>
  );
}

export default DashboardHome;