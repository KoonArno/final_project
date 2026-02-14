// File: web/src/AttendanceLogPage.js
// ❗️❗️ [แก้ไข] - เพิ่มตรรกะ "ขั้นเด็ดขาด" (Defensive Logic) ❗️❗️

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Box, Typography, Card, CardContent, Link, Chip, Alert, CircularProgress } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import { api } from './auth';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import dayjs from 'dayjs';

export default function AttendanceLogPage() {
  const [searchParams] = useSearchParams();
  const subjectId = searchParams.get('subject_id');

  const [roster, setRoster] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null); 
  const [subjectName, setSubjectName] = useState(null); 
  const [scheduleMessage, setScheduleMessage] = useState(''); 
  const [loading, setLoading] = useState(false); 
  const [error, setError] = useState('');
  const [scheduleRules, setScheduleRules] = useState([]);
  const [isLoadingDate, setIsLoadingDate] = useState(true);
  const [currentSchedule, setCurrentSchedule] = useState(null); 

  // (ฟังก์ชัน checkDateDisabled ... ไม่เปลี่ยนแปลง)
  const checkDateDisabled = useCallback((date, rules) => {
    if (rules.length === 0) return true;
    const dayOfWeek = date.day(); 
    for (const rule of rules) {
      if (rule.day_of_week === dayOfWeek) {
        const startDate = dayjs(rule.start_date).startOf('day');
        const endDate = dayjs(rule.end_date).startOf('day');
        if ( (date.isAfter(startDate) || date.isSame(startDate, 'day')) &&
             (date.isBefore(endDate) || date.isSame(endDate, 'day')) )
        {
          return false; 
        }
      }
    }
    return true; 
  }, []);

  // (ฟังก์ชัน findDefaultDate ... ไม่เปลี่ยนแปลง)
  const findDefaultDate = useCallback((rules) => {
    const today = dayjs().startOf('day');
    if (!checkDateDisabled(today, rules)) return today;
    let futureDate = today.add(1, 'day'); 
    for (let i = 0; i < 3; i++) { 
        if (!checkDateDisabled(futureDate, rules)) return futureDate; 
        futureDate = futureDate.add(1, 'day');
    }
    let pastDate = today.subtract(1, 'day'); 
    for (let i = 0; i < 14; i++) { 
      if (!checkDateDisabled(pastDate, rules)) return pastDate;
      pastDate = pastDate.subtract(1, 'day');
    }
    return today; 
  }, [checkDateDisabled]);


  // (useEffect 1: ดึง "กฎ" และ "คำนวณวันที่" ... ไม่เปลี่ยนแปลง)
  useEffect(() => {
    if (!subjectId) {
      setError('Please select a subject from the dashboard.');
      setSubjectName(null);
      setScheduleRules([]);
      setRoster([]);
      setIsLoadingDate(false); 
      return;
    }
    setSubjectName(null);
    setScheduleRules([]);
    setRoster([]);
    setSelectedDate(null); 
    setError('');
    setIsLoadingDate(true); 
    setCurrentSchedule(null); 

    api.get(`/admin/subjects/${subjectId}/details`)
      .then(res => setSubjectName({ id: subjectId, name: res.data.name }))
      .catch(err => console.error("Failed to fetch subject details", err)); 

    // (เรียก API ดึง "กฎ")
    api.get(`/admin/subjects/${subjectId}/schedules`)
      .then(res => {
        const rules = res.data;
        setScheduleRules(rules); 
        const defaultDate = findDefaultDate(rules);
        setSelectedDate(defaultDate);
      })
      .catch(err => {
        console.error("Failed to fetch rules", err);
        setError('Failed to load subject rules.');
      })
      .finally(() => {
        setIsLoadingDate(false); 
      });
  }, [subjectId, findDefaultDate]);

  // (useEffect 2: ดึง "Roster" ... ไม่เปลี่ยนแปลง)
  useEffect(() => {
    if (!subjectId || !selectedDate) {
      return; 
    }
    setLoading(true); 
    setScheduleMessage('');
    setRoster([]);
    setCurrentSchedule(null); 
    setError(prevError => (prevError === 'Failed to load subject rules.' ? prevError : ''));
    const dateQuery = selectedDate.format('YYYY-MM-DD');

    // (เรียก API Roster)
    api.get(`/admin/subjects/${subjectId}/daily-roster?date=${dateQuery}`)
      .then(response => {
        const { schedule, roster, message } = response.data;
        setCurrentSchedule(schedule); 
        if (message) setScheduleMessage(message);
        if (schedule) setScheduleMessage(`Class Time: ${schedule.start_time} - ${schedule.end_time}`);
        setRoster(roster);
      })
      .catch(err => {
        setError(prev => prev || 'Failed to fetch roster: ' + (err.response?.data?.error || err.message));
      })
      .finally(() => setLoading(false));
  }, [subjectId, selectedDate]); 

  
  // ⭐️ [นี่คือจุดที่แก้ไข] ⭐️
  const columns = useMemo(() => {
    
    const now = dayjs();
    const today = dayjs().startOf('day');
    const isPastDate = selectedDate ? selectedDate.isBefore(today, 'day') : false;
    const isFutureDate = selectedDate ? selectedDate.isAfter(today, 'day') : false;
    const isToday = selectedDate ? selectedDate.isSame(today, 'day') : false;

    let isClassTimeOver = false;
    if (isToday && currentSchedule && currentSchedule.end_time) {
        try {
            const [endHH, endMM] = currentSchedule.end_time.split(':').map(Number);
            const classEndTime = dayjs().hour(endHH).minute(endMM);
            if (now.isAfter(classEndTime)) {
                isClassTimeOver = true;
            }
        } catch (e) {
            console.error("Error parsing end_time:", e);
        }
    }

    return [
      { field: 'username', headerName: 'รหัสนักศึกษา', width: 150 },
      { field: 'full_name', headerName: 'ชื่อ - นามสกุล', width: 250 },
      { 
        field: 'status', 
        headerName: 'สถานะ', 
        width: 130,
        renderCell: (params) => {
            // (Present, Late, Not_Checked_In, หรือ 'Absent' จาก API เก่า)
            const status = params.value; 
            
            // 1. ถ้าเป็นวันในอนาคต -> แสดง -
            if (isFutureDate) return <Chip label="-" size="small" />;
            
            // 2. ถ้ามาเรียน (Present/Late) -> แสดงตามจริง
            if (status === 'Present') return <Chip label="มาเรียน" color="success" size="small" />;
            if (status === 'Late') return <Chip label="มาสาย" color="warning" size="small" />;
            
            // 3. ❗️ [แก้ไข] - ถ้าสถานะคือ "ไม่มา" (ไม่ว่าจะ 'Absent' หรือ 'Not_Checked_In')
            if (status === 'Absent' || status === 'Not_Checked_In') {
                // 3.1 ถ้าเป็นวันในอดีต -> ขาด
                if (isPastDate) return <Chip label="ขาดเรียน" color="error" size="small" />;
                
                // 3.2 ถ้าเป็นวันนี้
                if (isToday) {
                    // ถ้าเวลาเลิกเรียน "ผ่านไปแล้ว" -> ขาด
                    if (isClassTimeOver) return <Chip label="ขาดเรียน" color="error" size="small" />;
                    
                    // ถ้าเวลาเลิกเรียน "ยังไม่ถึง" (เหมือนในรูปของคุณ) -> ยังไม่ตัดสิน
                    return <Chip label="-" size="small" />;
                }
            }
            
            // (Default หรือถ้าไม่มีคลาสในวันนั้น)
            return <Chip label="-" size="small" />;
        }
      },
      { 
        field: 'check_in_time', 
        headerName: 'เวลาเช็คอิน', 
        width: 200, 
        type: 'dateTime',
        valueGetter: (value) => value ? new Date(value) : null,
        valueFormatter: (value) => (isFutureDate || !value) ? 'N/A' : value.toLocaleString()
      },
      { 
        field: 'image_url', 
        headerName: 'Image', 
        width: 150,
        renderCell: (params) => {
            if (isFutureDate || !params.value) return '-';
            return <Link href={`${api.defaults.baseURL}${params.value}`} target="_blank" rel="noopener noreferrer">View Image</Link>;
        }
      },
    ];
  }, [selectedDate, currentSchedule]); // (Dependency ถูกต้องแล้ว)


  const pageTitle = subjectName 
    ? `Daily Roster: ${subjectName.name}` 
    : "Attendance Roster";

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <Card>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Box>
                <Typography variant="h5" gutterBottom>{pageTitle}</Typography>
                {subjectId && scheduleMessage && (
                  <Typography variant="body1" color="text.secondary">
                    {scheduleMessage}
                  </Typography>
                )}
            </Box>
            {isLoadingDate ? (
              <CircularProgress size={40} />
            ) : (
              <DatePicker
                label="Select Date"
                value={selectedDate}
                onChange={(newValue) => setSelectedDate(newValue)}
                disabled={!subjectId}
                shouldDisableDate={(date) => checkDateDisabled(date, scheduleRules)} 
              />
            )}
          </Box>
          
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          
          <Box sx={{ height: 600, width: '100%', mt: 2 }}>
            <DataGrid
              rows={roster}
              columns={columns} 
              getRowId={(row) => row.user_id} 
              loading={loading || isLoadingDate} 
              initialState={{
                pagination: { paginationModel: { pageSize: 25 } },
                sorting: { 
                  sortModel: [{ field: 'username', sort: 'asc' }],
                },
              }}
              pageSizeOptions={[10, 25, 50, 100]}
            />
          </Box>
        </CardContent>
      </Card>
    </LocalizationProvider>
  );
}