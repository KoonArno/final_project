// File: web/src/SubjectManagement.js
// (นี่คือเวอร์ชันที่ใช้ลิงก์แบบ Relative ที่ถูกต้อง)

import React, { useState, useEffect } from 'react';
import { Box, Button, Typography, Alert, Link } from '@mui/material'; 
import { DataGrid, GridActionsCellItem } from '@mui/x-data-grid';
import { api } from './auth';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { Link as RouterLink } from 'react-router-dom'; 

import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import FormControlLabel from '@mui/material/FormControlLabel';
import Checkbox from '@mui/material/Checkbox';

const SubjectManagement = () => {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [currentSubject, setCurrentSubject] = useState(null); 
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    isActive: true,
  });

  const fetchSubjects = () => {
    setLoading(true);
    api.get('/admin/subjects')
      .then(response => {
        setSubjects(response.data);
        setError('');
      })
      .catch(err => {
        setError('Failed to fetch subjects: ' + (err.response?.data?.error || err.message));
        console.error(err);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchSubjects();
  }, []);

  const handleCreateNew = () => {
    setCurrentSubject(null);
    setFormData({ code: '', name: '', description: '', isActive: true });
    setOpen(true);
  };

  const handleEditClick = (id) => {
    const subject = subjects.find(s => s.subject_id === id);
    if (subject) {
      setCurrentSubject(subject);
      setFormData({
        code: subject.code,
        name: subject.name,
        description: subject.description || '',
        isActive: subject.is_active,
      });
      setOpen(true);
    }
  };

  const handleDeleteClick = (id) => {
    if (window.confirm('Are you sure you want to delete this subject? This might fail if users or logs are linked.')) {
      api.delete(`/admin/subjects/${id}`)
        .then(() => {
          fetchSubjects(); 
        })
        .catch(err => {
          setError('Failed to delete subject: ' + (err.response?.data?.error || err.message));
        });
    }
  };

  const handleClose = () => {
    setOpen(false);
  };

  const handleFormChange = (event) => {
    const { name, value, type, checked } = event.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setError('');

    const apiCall = currentSubject
      ? api.put(`/admin/subjects/${currentSubject.subject_id}`, formData) 
      : api.post('/admin/subjects', formData); 

    apiCall.then(() => {
      fetchSubjects(); 
      handleClose();
    })
    .catch(err => {
      setError('Failed to save subject: ' + (err.response?.data?.error || err.message));
    });
  };

  // ⭐️ [นี่คือจุดสำคัญ] ⭐️
  const columns = [
    { field: 'code', headerName: 'Code', width: 130 },
    { 
      field: 'name', 
      headerName: 'Subject Name', 
      width: 250,
      renderCell: (params) => (
        <Link 
          component={RouterLink} 
          to={`${params.row.subject_id}`} // ✅ <--- ลิงก์แบบ Relative (ไม่มี / ข้างหน้า)
          underline="hover"
        >
          {params.value}
        </Link>
      )
    },
    { field: 'description', headerName: 'Description', width: 250 },
    { 
      field: '_count_users', 
      headerName: 'Users', 
      width: 90, 
      type: 'number',
      valueGetter: (value, row) => row._count.users
    },
    { 
      field: '_count_rules', 
      headerName: 'Rules', 
      width: 90, 
      type: 'number',
      valueGetter: (value, row) => row._count.class_schedules
    },
    { 
      field: 'is_active', 
      headerName: 'Active', 
      width: 90, 
      type: 'boolean' 
    },
    {
      field: 'actions',
      type: 'actions',
      headerName: 'Actions',
      width: 150,
      cellClassName: 'actions',
      getActions: ({ id }) => {
        return [
          <GridActionsCellItem
            icon={<EditIcon />}
            label="Edit"
            className="textPrimary"
            onClick={() => handleEditClick(id)}
            color="inherit"
          />,
          <GridActionsCellItem
            icon={<DeleteIcon />}
            label="Delete"
            onClick={() => handleDeleteClick(id)}
            color="inherit"
          />,
        ];
      },
    },
  ];

  return (
    <Box sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h5">Subject Management</Typography>
        <Button
          variant="contained"
          color="primary"
          startIcon={<AddIcon />}
          onClick={handleCreateNew}
        >
          Create Subject
        </Button>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      
      <Box sx={{ height: 600, width: '100%' }}>
        <DataGrid
          rows={subjects}
          columns={columns}
          getRowId={(row) => row.subject_id}
          loading={loading}
          initialState={{
            sorting: { sortModel: [{ field: 'name', sort: 'asc' }] },
          }}
        />
      </Box>

      {/* (Modal ... ไม่เปลี่ยนแปลง) */}
      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
        <form onSubmit={handleSubmit}>
          <DialogTitle>{currentSubject ? 'Edit Subject' : 'Create New Subject'}</DialogTitle>
          <DialogContent>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <TextField
              autoFocus
              margin="dense"
              label="Subject Code"
              type="text"
              fullWidth
              variant="outlined"
              name="code"
              value={formData.code}
              onChange={handleFormChange}
              required
            />
            <TextField
              margin="dense"
              label="Subject Name"
              type="text"
              fullWidth
              variant="outlined"
              name="name"
              value={formData.name}
              onChange={handleFormChange}
              required
            />
            <TextField
              margin="dense"
              label="Description"
              type="text"
              fullWidth
              variant="outlined"
              name="description"
              value={formData.description}
              onChange={handleFormChange}
              multiline
              rows={3}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={formData.isActive}
                  onChange={handleFormChange}
                  name="isActive"
                  color="primary"
                />
              }
              label="Is Active"
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={handleClose}>Cancel</Button>
            <Button type="submit" color="primary">Save</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
};

export default SubjectManagement;