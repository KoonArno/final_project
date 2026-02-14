// File: web/src/SubjectEnrollmentPage.js
// ✅✅ [อัปเดต 2025-11-04] - ปรับ DataGrid ให้ autoHeight พอดีกับเนื้อหา
// - เพิ่ม autoHeight ให้ทั้ง UserEnrollmentList และ ScheduleList
// - เปลี่ยน fixed height เป็น auto + minHeight

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Typography, Button, Alert, Paper, Grid, CircularProgress, Stack } from '@mui/material';
import { DataGrid, GridActionsCellItem } from '@mui/x-data-grid';
import { api } from './auth';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import AddIcon from '@mui/icons-material/Add';
import FaceIcon from '@mui/icons-material/Face';
import FaceRetouchingOffIcon from '@mui/icons-material/FaceRetouchingOff';
import PersonAddIcon from '@mui/icons-material/PersonAdd'; 

// Modal imports
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import dayjs from 'dayjs';

// Common sx helper for DataGrid inside rounded Paper
const gridSX = {
  border: 0,
  '& .MuiDataGrid-footerContainer': { borderTop: 'none' },
};

// Component: UserEnrollmentList
const UserEnrollmentList = ({ users, error, onUnenroll }) => {
  const columns = [
    { field: 'username', headerName: 'Student ID', width: 130 },
    { field: 'full_name', headerName: 'Full Name', flex: 1 },
    {
      field: 'face_registered',
      headerName: 'Face',
      width: 80,
      renderCell: (params) => (params.value ? <FaceIcon color="success" /> : <FaceRetouchingOffIcon color="disabled" />),
    },
    { field: 'is_active', headerName: 'Active', width: 80, type: 'boolean' },
    {
      field: 'actions',
      type: 'actions',
      headerName: 'Actions',
      width: 80,
      getActions: ({ row }) => [
        <GridActionsCellItem
          icon={<DeleteIcon />}
          label="Unenroll"
          onClick={() => onUnenroll(row.user_id, row.full_name, row.subjects)}
          color="inherit"
        />,
      ],
    },
  ];

  return (
    <Paper sx={{ p: 2, width: '100%', overflow: 'hidden', borderRadius: 2 }}>
      <Typography variant="h6" gutterBottom>
        Enrolled Students
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <Box sx={{ height: users.length === 0 ? 200 : 'auto', minHeight: 200 }}>
        <DataGrid
          rows={users}
          columns={columns}
          getRowId={(row) => row.user_id}
          initialState={{
            pagination: { paginationModel: { pageSize: 10 } },
            sorting: { sortModel: [{ field: 'username', sort: 'asc' }] },
          }}
          pageSizeOptions={[5, 10, 20]}
          disableRowSelectionOnClick
          autoHeight
          sx={gridSX}
        />
      </Box>
    </Paper>
  );
};

// Component: ScheduleList
const ScheduleList = ({ schedules, error, onEdit, onDelete }) => {
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const columns = [
    { field: 'day_of_week', headerName: 'Day', width: 80, valueFormatter: (value) => daysOfWeek[value] || 'N/A' },
    { field: 'start_time', headerName: 'Start', width: 90 },
    { field: 'end_time', headerName: 'End', width: 90 },
    {
      field: 'start_date',
      headerName: 'Start Date',
      flex: 1,
      minWidth: 100,
      valueGetter: (value) => new Date(value),
      valueFormatter: (value) => value.toLocaleDateString(),
    },
    {
      field: 'end_date',
      headerName: 'End Date',
      flex: 1,
      minWidth: 100,
      valueGetter: (value) => new Date(value),
      valueFormatter: (value) => value.toLocaleDateString(),
    },
    { field: 'is_active', headerName: 'Active', width: 80, type: 'boolean' },
    {
      field: 'actions',
      type: 'actions',
      headerName: 'Actions',
      width: 80,
      getActions: ({ row }) => [
        <GridActionsCellItem icon={<EditIcon />} label="Edit" onClick={() => onEdit(row)} />,
        <GridActionsCellItem icon={<DeleteIcon />} label="Delete" onClick={() => onDelete(row.schedule_id)} />,
      ],
    },
  ];

  return (
    <Paper sx={{ p: 2, width: '100%', overflow: 'hidden', borderRadius: 2 }}>
      <Typography variant="h6" gutterBottom>
        Class Schedules
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <Box sx={{ height: schedules.length === 0 ? 200 : 'auto', minHeight: 200 }}>
        <DataGrid
          rows={schedules}
          columns={columns}
          getRowId={(row) => row.schedule_id}
          initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
          pageSizeOptions={[5, 10]}
          disableRowSelectionOnClick
          autoHeight
          sx={gridSX}
        />
      </Box>
    </Paper>
  );
};

// Component: EnrollUserModal
const EnrollUserModal = ({ open, onClose, allUsers, enrolledUsers, onSubmit, error }) => {
  const [selectionModel, setSelectionModel] = useState([]);
  const availableUsers = useMemo(() => {
    const enrolledIds = new Set(enrolledUsers.map((u) => u.user_id));
    return allUsers.filter((u) => !enrolledIds.has(u.user_id));
  }, [allUsers, enrolledUsers]);

  const columns = [
    { field: 'username', headerName: 'Student ID', width: 150 },
    { field: 'full_name', headerName: 'Full Name', flex: 1 },
    {
      field: 'face_registered',
      headerName: 'Face',
      width: 100,
      renderCell: (params) => (params.value ? <FaceIcon color="success" /> : <FaceRetouchingOffIcon color="disabled" />),
    },
  ];

  const handleSubmit = () => onSubmit(selectionModel);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>Enroll Existing Users</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Box sx={{ height: 400, width: '100%', mt: 1 }}>
          <DataGrid
            rows={availableUsers}
            columns={columns}
            getRowId={(row) => row.user_id}
            checkboxSelection
            onRowSelectionModelChange={(newSelection) => setSelectionModel(newSelection)}
            rowSelectionModel={selectionModel}
            sx={gridSX}
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button onClick={handleSubmit} variant="contained" disabled={selectionModel.length === 0}>
          Enroll {selectionModel.length} User(s)
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// Main Component - SubjectEnrollmentPage
export default function SubjectEnrollmentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [subject, setSubject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [allUsers, setAllUsers] = useState([]);
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [enrollError, setEnrollError] = useState('');

  // Fetch subject details
  const fetchSubjectDetails = useCallback(() => {
    setLoading(true);
    Promise.all([api.get(`/admin/subjects/${id}/details`), api.get('/users')])
      .then(([subjectRes, usersRes]) => {
        setSubject(subjectRes.data);
        setAllUsers(usersRes.data);
      })
      .catch((err) => {
        setError('Failed to load subject details: ' + (err.response?.data?.error || err.message));
        if (err.response && err.response.status === 404) {
          navigate('/subjects');
        }
      })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  useEffect(() => {
    fetchSubjectDetails();
  }, [fetchSubjectDetails]);

  // Handle file change
  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (file) handleFileUpload(file);
    event.target.value = null; // reset input
  };

  // Handle file upload
  const handleFileUpload = (file) => {
    setUploadError('');
    setUploadSuccess('');
    const formData = new FormData();
    formData.append('file', file);
    api
      .post(`/admin/subjects/${id}/import-users`, formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((res) => {
        setUploadSuccess(res.data.message || 'Import successful.');
        fetchSubjectDetails();
      })
      .catch((err) => {
        setUploadError('Upload failed: ' + (err.response?.data?.error || err.message));
      });
  };

  // Handle unenroll
  const handleUnenroll = (userId, name, userSubjects) => {
    if (window.confirm(`Are you sure you want to unenroll ${name} (ID: ${userId})? This will remove them from this subject.`)) {
      const currentSubjectIds = userSubjects.map((s) => s.subject_id);
      const subjectIdToUnenroll = parseInt(id);
      const newSubjectIds = currentSubjectIds.filter((subId) => subId !== subjectIdToUnenroll);
      api
        .put(`/users/${userId}`, { subjectIds: newSubjectIds })
        .then(() => fetchSubjectDetails())
        .catch((err) => setError('Failed to unenroll user: ' + (err.response?.data?.error || err.message)));
    }
  };

  // Handle enroll submit
  const handleEnrollSubmit = (selectedUserIds) => {
    setEnrollError('');
    const subjectIdToAdd = parseInt(id);
    const updatePromises = selectedUserIds.map((userId) => {
      const user = allUsers.find((u) => u.user_id === userId);
      if (!user) return Promise.reject(new Error(`User ${userId} not found`));
      const currentSubjectIds = user.subjects.map((s) => s.subject_id);
      const newSubjectIds = [...new Set([...currentSubjectIds, subjectIdToAdd])];
      return api.put(`/users/${userId}`, { subjectIds: newSubjectIds });
    });

    Promise.all(updatePromises)
      .then(() => {
        setIsEnrollModalOpen(false);
        fetchSubjectDetails();
      })
      .catch((err) => {
        setEnrollError('Failed to enroll users: ' + (err.response?.data?.error || err.message));
      });
  };

  // Schedule modal state
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [currentSchedule, setCurrentSchedule] = useState(null);
  const [scheduleFormData, setScheduleFormData] = useState({
    day_of_week: 1,
    start_time: dayjs().hour(9).minute(0),
    end_time: dayjs().hour(12).minute(0),
    start_date: dayjs().startOf('month'),
    end_date: dayjs().endOf('month'),
    is_active: true,
  });

  const handleOpenScheduleModal = (schedule = null) => {
    if (schedule) {
      setCurrentSchedule(schedule);
      setScheduleFormData({
        day_of_week: schedule.day_of_week,
        start_time: dayjs(schedule.start_time, 'HH:mm'),
        end_time: dayjs(schedule.end_time, 'HH:mm'),
        start_date: dayjs(schedule.start_date),
        end_date: dayjs(schedule.end_date),
        is_active: schedule.is_active,
      });
    } else {
      setCurrentSchedule(null);
      setScheduleFormData({
        day_of_week: 1,
        start_time: dayjs().hour(9).minute(0),
        end_time: dayjs().hour(12).minute(0),
        start_date: dayjs().startOf('month'),
        end_date: dayjs().endOf('month'),
        is_active: true,
      });
    }
    setScheduleModalOpen(true);
  };

  const handleCloseScheduleModal = () => setScheduleModalOpen(false);

  const handleSaveSchedule = () => {
    const payload = {
      ...scheduleFormData,
      start_time: scheduleFormData.start_time.format('HH:mm'),
      end_time: scheduleFormData.end_time.format('HH:mm'),
      start_date: scheduleFormData.start_date.format('YYYY-MM-DD'),
      end_date: scheduleFormData.end_date.format('YYYY-MM-DD'),
    };

    const apiCall = currentSchedule
      ? api.put(`/admin/schedules/${currentSchedule.schedule_id}`, payload)
      : api.post(`/admin/subjects/${id}/schedules`, payload);

    apiCall
      .then(() => {
        fetchSubjectDetails();
        handleCloseScheduleModal();
      })
      .catch((err) => {
        setError('Failed to save schedule: ' + (err.response?.data?.error || err.message));
      });
  };

  const handleDeleteSchedule = (scheduleId) => {
    if (window.confirm('Are you sure you want to delete this schedule rule?')) {
      api
        .delete(`/admin/schedules/${scheduleId}`)
        .then(() => fetchSubjectDetails())
        .catch((err) => setError('Failed to delete schedule: ' + (err.response?.data?.error || err.message)));
    }
  };

  if (loading && !subject) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error && !subject) {
    return <Alert severity="error">{error}</Alert>;
  }

  if (!subject) {
    return <Typography>Subject not found.</Typography>;
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Box sx={{ p: 2 }}>
        <Typography variant="h4" gutterBottom>
          {subject.name} ({subject.code})
        </Typography>
        <Typography variant="body1" gutterBottom>
          {subject.description || 'No description.'}
        </Typography>

        {/* Buttons Section */}
        <Grid container spacing={2} sx={{ mt: 2, mb: 2 }}>
          <Grid item xs={12} md={6}>
            <Stack direction="row" spacing={2}>
              <Button
                variant="outlined"
                component="label"
                startIcon={<PersonAddIcon />}
                onClick={() => {
                  setEnrollError('');
                  setIsEnrollModalOpen(true);
                }}
              >
                Enroll Existing User
              </Button>
              <Button variant="contained" component="label" startIcon={<CloudUploadIcon />}> 
                Import Users
                <input type="file" hidden accept=".csv, .xlsx" onChange={handleFileChange} />
              </Button>
            </Stack>
          </Grid>
          <Grid item xs={12} md={6}>
            <Stack direction="row" spacing={2} sx={{ justifyContent: 'flex-end' }}>
              <Button variant="contained" color="secondary" startIcon={<AddIcon />} onClick={() => handleOpenScheduleModal(null)}>
                Add Schedule Rule
              </Button>
            </Stack>
          </Grid>
        </Grid>

        {uploadError && <Alert severity="error" sx={{ mb: 2 }}>{uploadError}</Alert>}
        {uploadSuccess && <Alert severity="success" sx={{ mb: 2 }}>{uploadSuccess}</Alert>}

        {/* Tables Section */}
        <Grid container spacing={2}>
          <Grid item xs={12} md={6}>
            <UserEnrollmentList users={subject.users} error={error} onUnenroll={handleUnenroll} />
          </Grid>
          <Grid item xs={12} md={6}>
            <ScheduleList
              schedules={subject.class_schedules}
              error={error}
              onEdit={handleOpenScheduleModal}
              onDelete={handleDeleteSchedule}
            />
          </Grid>
        </Grid>

        {/* Enroll User Modal */}
        <EnrollUserModal
          open={isEnrollModalOpen}
          onClose={() => setIsEnrollModalOpen(false)}
          allUsers={allUsers}
          enrolledUsers={subject.users}
          onSubmit={handleEnrollSubmit}
          error={enrollError}
        />

        {/* Schedule Modal */}
        <Dialog open={scheduleModalOpen} onClose={handleCloseScheduleModal} maxWidth="sm" fullWidth>
          <DialogTitle>{currentSchedule ? 'Edit Schedule Rule' : 'New Schedule Rule'}</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ pt: 1 }}>
              <Grid item xs={12}>
                <FormControl fullWidth>
                  <InputLabel id="day-select-label">Day of Week</InputLabel>
                  <Select
                    labelId="day-select-label"
                    value={scheduleFormData.day_of_week}
                    label="Day of Week"
                    onChange={(e) => setScheduleFormData((p) => ({ ...p, day_of_week: e.target.value }))}
                  >
                    <MenuItem value={1}>Monday</MenuItem>
                    <MenuItem value={2}>Tuesday</MenuItem>
                    <MenuItem value={3}>Wednesday</MenuItem>
                    <MenuItem value={4}>Thursday</MenuItem>
                    <MenuItem value={5}>Friday</MenuItem>
                    <MenuItem value={6}>Saturday</MenuItem>
                    <MenuItem value={0}>Sunday</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6}>
                <TimePicker
                  label="Start Time"
                  value={scheduleFormData.start_time}
                  onChange={(newValue) => setScheduleFormData((p) => ({ ...p, start_time: newValue }))}
                  sx={{ width: '100%' }}
                  ampm={false}
                />
              </Grid>
              <Grid item xs={6}>
                <TimePicker
                  label="End Time"
                  value={scheduleFormData.end_time}
                  onChange={(newValue) => setScheduleFormData((p) => ({ ...p, end_time: newValue }))}
                  sx={{ width: '100%' }}
                  ampm={false}
                />
              </Grid>
              <Grid item xs={6}>
                <DatePicker
                  label="Start Date"
                  value={scheduleFormData.start_date}
                  onChange={(newValue) => setScheduleFormData((p) => ({ ...p, start_date: newValue }))}
                  sx={{ width: '100%' }}
                />
              </Grid>
              <Grid item xs={6}>
                <DatePicker
                  label="End Date"
                  value={scheduleFormData.end_date}
                  onChange={(newValue) => setScheduleFormData((p) => ({ ...p, end_date: newValue }))}
                  sx={{ width: '100%' }}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseScheduleModal}>Cancel</Button>
            <Button onClick={handleSaveSchedule} variant="contained">
              Save
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </LocalizationProvider>
  );
}