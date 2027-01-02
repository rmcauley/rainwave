import BugReportOutlinedIcon from '@mui/icons-material/BugReportOutlined';
import FavoriteBorderOutlinedIcon from '@mui/icons-material/FavoriteBorderOutlined';
import LibraryMusicOutlinedIcon from '@mui/icons-material/LibraryMusicOutlined';
import QueueMusicOutlinedIcon from '@mui/icons-material/QueueMusicOutlined';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import {
  AppBar,
  Box,
  Chip,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
} from '@mui/material';
import { Link, Outlet } from '@tanstack/react-router';
import type { JSX } from 'react';

const drawerWidth = 240;

const navigationItems = [
  { label: 'Power Hours', to: '/power-hours', icon: <QueueMusicOutlinedIcon /> },
  { label: 'Albums', to: '/albums', icon: <LibraryMusicOutlinedIcon /> },
  { label: 'Add Donation', to: '/donations', icon: <FavoriteBorderOutlinedIcon /> },
  { label: 'JS Errors', to: '/js-errors', icon: <BugReportOutlinedIcon /> },
  { label: 'Music Scan Errors', to: '/music-scan-errors', icon: <ReportProblemOutlinedIcon /> },
] as const;

export function AdminPanelLayout(): JSX.Element {
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar
        position="fixed"
        color="default"
        elevation={0}
        sx={{ ml: `${drawerWidth}px`, width: `calc(100% - ${drawerWidth}px)` }}
      >
        <Toolbar>
          <Typography variant="h5" component="h1" sx={{ flexGrow: 1 }}>
            Rainwave Admin Panel
          </Typography>
          {__DEV_BACKEND__ ? <Chip color="warning" label={`Backend: ${__DEV_BACKEND__}`} /> : null}
        </Toolbar>
      </AppBar>
      <Drawer
        variant="permanent"
        sx={{
          'width': drawerWidth,
          'flexShrink': 0,
          '& .MuiDrawer-paper': {
            width: drawerWidth,
            boxSizing: 'border-box',
            bgcolor: 'background.paper',
          },
        }}
      >
        <Toolbar>
          <Typography variant="h6" component="div">
            Admin Tools
          </Typography>
        </Toolbar>
        <List sx={{ px: 1 }}>
          {navigationItems.map((item) => (
            <ListItemButton
              key={item.to}
              component={Link}
              to={item.to}
              sx={{
                'borderRadius': 1,
                'mb': 0.5,
                '&.active': {
                  bgcolor: 'action.selected',
                },
              }}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          ))}
        </List>
      </Drawer>
      <Box component="main" sx={{ flexGrow: 1, minWidth: 0, p: 3 }}>
        <Toolbar />
        <Outlet />
      </Box>
    </Box>
  );
}
